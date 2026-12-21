import {
  SEED_STAGES,
  SEED_BADGES,
  SEED_ANNOUNCEMENTS,
} from "../../../server/seedStages.ts";
import { SEED_LESSONS } from "../../../server/seedLessons.ts";
import { SEED_PUZZLES, SEED_EXAMS } from "../../../server/seedChallenges.ts";
import {
  PACK_100_PUZZLES,
  CANONICAL_CATEGORIES,
  canonicalizeCategory,
} from "../../../server/puzzles/index.ts";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

const decode = (value) =>
  Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - value.length % 4) % 4)),
    (c) => c.charCodeAt(0),
  );

async function getAdmin(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return null;
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 16) return null;

  try {
    const token = authorization.slice(7).trim();
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(env.SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      decode(signature),
      new TextEncoder().encode(payload),
    );
    if (!valid) return null;

    const claims = JSON.parse(new TextDecoder().decode(decode(payload)));
    if (!claims.uid || !claims.exp || claims.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    const user = await env.cyberquest.prepare(
      "SELECT id, role FROM users WHERE id = ?",
    ).bind(claims.uid).first();

    return user?.role === "admin" ? user : null;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return json({ error: "Use POST for this one-time content restoration." }, 405);
  }

  if (!env.cyberquest) {
    return json({ error: "D1 binding 'cyberquest' is missing." }, 500);
  }

  const admin = await getAdmin(request, env);
  if (!admin) {
    return json({ error: "Administrator authentication required." }, 403);
  }

  const db = env.cyberquest;
  const now = new Date().toISOString();
  const lessonByCategory = new Map(
    CANONICAL_CATEGORIES.map((item) => [item.category, item.relatedLessonId]),
  );

  const groups = {
    stages: [],
    lessons: [],
    puzzles: [],
    exams: [],
    badges: [],
    announcements: [],
    aiConfig: [],
  };

  for (const s of SEED_STAGES) {
    groups.stages.push(db.prepare(`
      INSERT OR IGNORE INTO stages
      (id, stage_order, title, subtitle, description, required_xp_to_unlock,
       required_lessons_from_prev_stage, topics_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      s.id, s.order, s.title, s.subtitle, s.description,
      s.requiredXpToUnlock, s.requiredLessonsFromPrevStage,
      JSON.stringify(s.topics), s.isPublished ? 1 : 0,
    ));
  }

  for (const l of SEED_LESSONS) {
    groups.lessons.push(db.prepare(`
      INSERT OR IGNORE INTO lessons
      (id, stage_id, stage_order, slug, title, summary, estimated_minutes,
       xp_reward, difficulty, content_json, is_published, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      l.id, l.stageId, l.stageOrder, l.slug, l.title, l.summary,
      l.estimatedMinutes, l.xpReward, l.difficulty, JSON.stringify(l),
      l.isPublished ? 1 : 0, now,
    ));
  }

  const allPuzzles = [
    ...SEED_PUZZLES.map((p) => {
      const category = canonicalizeCategory(p.category, p.id);
      return {
        ...p,
        estimatedMinutes: p.estimatedMinutes ?? 10,
        terminalSim: null,
        isWeekly: false,
        isTimed: false,
        relatedLessonId: lessonByCategory.get(category) || "les-1-arch",
        nextPuzzleId: p.relatedIds?.[0] || null,
        stepByStepSolution: [p.solutionExplanation],
      };
    }),
    ...PACK_100_PUZZLES,
  ];

  for (const p of allPuzzles) {
    groups.puzzles.push(db.prepare(`
      INSERT OR IGNORE INTO puzzles (
        id, code, topic, subtopic, stage_order, difficulty, category, challenge_type,
        title, description, learning_objective, estimated_minutes, artifact, terminal_sim_json,
        options_json, input_placeholder, hints_json, accepted_answers_json, solution_explanation,
        step_by_step_json, xp_reward, is_ctf, is_daily, is_weekly, is_timed,
        related_ids_json, related_lesson_id, next_puzzle_id, solve_count, is_published, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      p.id, p.code, p.topic, p.subtopic, p.stageOrder, p.difficulty,
      p.category, p.challengeType, p.title, p.description, p.learningObjective,
      p.estimatedMinutes ?? 10, p.artifact ?? null,
      p.terminalSim ? JSON.stringify(p.terminalSim) : null,
      p.options ? JSON.stringify(p.options) : null,
      p.inputPlaceholder ?? null, JSON.stringify(p.hints),
      JSON.stringify(p.acceptedAnswers), p.solutionExplanation,
      JSON.stringify(p.stepByStepSolution || [p.solutionExplanation]),
      p.xpReward, p.isCtf ? 1 : 0, p.isDaily ? 1 : 0,
      p.isWeekly ? 1 : 0, p.isTimed ? 1 : 0,
      JSON.stringify(p.relatedIds || []),
      p.relatedLessonId || lessonByCategory.get(canonicalizeCategory(p.category, p.id)) || "les-1-arch",
      p.nextPuzzleId ?? null, 0, p.isPublished ? 1 : 0, now,
    ));
  }

  for (const ex of SEED_EXAMS) {
    groups.exams.push(db.prepare(`
      INSERT OR IGNORE INTO exams
      (id, title, description, scope_type, stage_order, topic_id,
       time_limit_minutes, passing_score_percent, xp_reward, questions_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      ex.id, ex.title, ex.description, ex.scopeType, ex.stageOrder ?? null,
      ex.topicId ?? null, ex.timeLimitMinutes, ex.passingScorePercent,
      ex.xpReward, JSON.stringify(ex.questions), ex.isPublished ? 1 : 0,
    ));
  }

  for (const b of SEED_BADGES) {
    groups.badges.push(db.prepare(`
      INSERT OR IGNORE INTO badges
      (id, title, description, criteria, tier, xp_bonus)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(b.id, b.title, b.description, b.criteria, b.tier, b.xpBonus));
  }

  for (const a of SEED_ANNOUNCEMENTS) {
    groups.announcements.push(db.prepare(`
      INSERT OR IGNORE INTO announcements
      (id, title, body, category, created_at, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      a.id, a.title, a.body, a.category, a.createdAt, a.isActive ? 1 : 0,
    ));
  }

  groups.aiConfig.push(db.prepare(`
    INSERT OR IGNORE INTO ai_config
    (id, model, thinking_level, hint_first_mode, custom_system_directive)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    "default", "gemini-4-hydrogen", "medium", 1,
    "Always emphasize ethical authorization, defensive root causes, and clear step-by-step reasoning.",
  ));

  const seeded = {};
  for (const [name, statements] of Object.entries(groups)) {
    let changes = 0;
    for (let i = 0; i < statements.length; i += 50) {
      const result = await db.batch(statements.slice(i, i + 50));
      for (const item of result) changes += Number(item.meta?.changes || 0);
    }
    seeded[name] = changes;
  }

  const counts = {};
  for (const table of ["stages", "lessons", "puzzles", "exams", "badges", "announcements"]) {
    const row = await db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first();
    counts[table] = Number(row?.total || 0);
  }

  return json({
    ok: true,
    message: "Original CyberQuest content restoration completed. Existing rows were preserved.",
    inserted: seeded,
    totals: counts,
    source: "Original repository seed files",
    note: "This endpoint uses INSERT OR IGNORE and never writes to users or student progress tables. Remove this route after confirming the restored content.",
  });
}
