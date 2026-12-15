import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { SEED_STAGES, SEED_BADGES, SEED_ANNOUNCEMENTS } from './seedStages.ts';
import { SEED_LESSONS } from './seedLessons.ts';
import { SEED_PUZZLES, SEED_EXAMS } from './seedChallenges.ts';
import { PACK_100_PUZZLES, canonicalizeCategory, CANONICAL_CATEGORIES } from './puzzles/index.ts';

const DB_PATH = path.resolve(process.cwd(), 'cyberquest.db');

export const db = new DatabaseSync(DB_PATH);

function ensurePuzzleColumns(): void {
  const existingCols = new Set(
    (db.prepare('PRAGMA table_info(puzzles)').all() as { name: string }[]).map((c) => c.name),
  );

  const additions: [string, string][] = [
    ['estimated_minutes', 'INTEGER NOT NULL DEFAULT 10'],
    ['terminal_sim_json', 'TEXT'],
    ['step_by_step_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['related_lesson_id', 'TEXT'],
    ['next_puzzle_id', 'TEXT'],
    ['is_weekly', 'INTEGER NOT NULL DEFAULT 0'],
    ['is_timed', 'INTEGER NOT NULL DEFAULT 0'],
    ['updated_at', 'TEXT'],
  ];

  for (const [col, def] of additions) {
    if (!existingCols.has(col)) {
      db.exec(`ALTER TABLE puzzles ADD COLUMN ${col} ${def}`);
    }
  }
}

export function initDatabase(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      handle TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      xp INTEGER NOT NULL DEFAULT 0,
      weekly_xp INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 1,
      last_active_date TEXT NOT NULL,
      learning_minutes INTEGER NOT NULL DEFAULT 0,
      total_attempts INTEGER NOT NULL DEFAULT 0,
      correct_attempts INTEGER NOT NULL DEFAULT 0,
      earned_badges TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stages (
      id TEXT PRIMARY KEY,
      stage_order INTEGER UNIQUE NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      required_xp_to_unlock INTEGER NOT NULL DEFAULT 0,
      required_lessons_from_prev_stage INTEGER NOT NULL DEFAULT 0,
      topics_json TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      stage_id TEXT NOT NULL,
      stage_order INTEGER NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      estimated_minutes INTEGER NOT NULL DEFAULT 30,
      xp_reward INTEGER NOT NULL DEFAULT 100,
      difficulty TEXT NOT NULL,
      content_json TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS puzzles (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      topic TEXT NOT NULL,
      subtopic TEXT NOT NULL,
      stage_order INTEGER NOT NULL,
      difficulty TEXT NOT NULL,
      category TEXT NOT NULL,
      challenge_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      learning_objective TEXT NOT NULL,
      estimated_minutes INTEGER NOT NULL DEFAULT 10,
      artifact TEXT,
      terminal_sim_json TEXT,
      options_json TEXT,
      input_placeholder TEXT,
      hints_json TEXT NOT NULL,
      accepted_answers_json TEXT NOT NULL,
      solution_explanation TEXT NOT NULL,
      step_by_step_json TEXT NOT NULL DEFAULT '[]',
      xp_reward INTEGER NOT NULL DEFAULT 100,
      is_ctf INTEGER NOT NULL DEFAULT 0,
      is_daily INTEGER NOT NULL DEFAULT 0,
      is_weekly INTEGER NOT NULL DEFAULT 0,
      is_timed INTEGER NOT NULL DEFAULT 0,
      related_ids_json TEXT NOT NULL DEFAULT '[]',
      related_lesson_id TEXT,
      next_puzzle_id TEXT,
      solve_count INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      scope_type TEXT NOT NULL,
      stage_order INTEGER,
      topic_id TEXT,
      time_limit_minutes INTEGER NOT NULL,
      passing_score_percent INTEGER NOT NULL,
      xp_reward INTEGER NOT NULL,
      questions_json TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS lesson_completions (
      user_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS puzzle_solves (
      user_id TEXT NOT NULL,
      puzzle_id TEXT NOT NULL,
      solved_at TEXT NOT NULL,
      PRIMARY KEY (user_id, puzzle_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS puzzle_hints_used (
      user_id TEXT NOT NULL,
      puzzle_id TEXT NOT NULL,
      hints_revealed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, puzzle_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS puzzle_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      puzzle_id TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      hints_used INTEGER NOT NULL DEFAULT 0,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      elapsed_seconds INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lab_completions (
      user_id TEXT NOT NULL,
      lab_id TEXT NOT NULL,
      xp_awarded INTEGER NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lab_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_results (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      exam_title TEXT NOT NULL,
      user_id TEXT NOT NULL,
      score_percent INTEGER NOT NULL,
      correct_count INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      xp_awarded INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      topic_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS badges (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      criteria TEXT NOT NULL,
      tier TEXT NOT NULL,
      xp_bonus INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_config (
      id TEXT PRIMARY KEY,
      model TEXT NOT NULL,
      thinking_level TEXT NOT NULL,
      hint_first_mode INTEGER NOT NULL DEFAULT 1,
      custom_system_directive TEXT NOT NULL
    );
  `);

  ensurePuzzleColumns();
  seedInitialData();
}

function seedInitialData(): void {
  const stageCount = Number((db.prepare('SELECT COUNT(*) as c FROM stages').get() as { c: number }).c);
  if (stageCount === 0) {
    const insertStage = db.prepare(`
      INSERT INTO stages (id, stage_order, title, subtitle, description, required_xp_to_unlock, required_lessons_from_prev_stage, topics_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of SEED_STAGES) {
      insertStage.run(
        s.id,
        s.order,
        s.title,
        s.subtitle,
        s.description,
        s.requiredXpToUnlock,
        s.requiredLessonsFromPrevStage,
        JSON.stringify(s.topics),
        s.isPublished ? 1 : 0,
      );
    }
  }

  const lessonCount = Number((db.prepare('SELECT COUNT(*) as c FROM lessons').get() as { c: number }).c);
  if (lessonCount === 0) {
    const insertLesson = db.prepare(`
      INSERT INTO lessons (id, stage_id, stage_order, slug, title, summary, estimated_minutes, xp_reward, difficulty, content_json, is_published, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = new Date().toISOString();
    for (const l of SEED_LESSONS) {
      insertLesson.run(
        l.id,
        l.stageId,
        l.stageOrder,
        l.slug,
        l.title,
        l.summary,
        l.estimatedMinutes,
        l.xpReward,
        l.difficulty,
        JSON.stringify(l),
        l.isPublished ? 1 : 0,
        now,
      );
    }
  }

  // Idempotent upsert of legacy puzzles + 100-puzzle core pack
  const insertPuzzleIgnore = db.prepare(`
    INSERT OR IGNORE INTO puzzles (
      id, code, topic, subtopic, stage_order, difficulty, category, challenge_type,
      title, description, learning_objective, estimated_minutes, artifact, terminal_sim_json,
      options_json, input_placeholder, hints_json, accepted_answers_json, solution_explanation,
      step_by_step_json, xp_reward, is_ctf, is_daily, is_weekly, is_timed,
      related_ids_json, related_lesson_id, next_puzzle_id, solve_count, is_published, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const lessonByCategory = new Map(CANONICAL_CATEGORIES.map((c) => [c.category as string, c.relatedLessonId]));
  const now = new Date().toISOString();

  for (const p of SEED_PUZZLES) {
    const canonCat = canonicalizeCategory(p.category, p.id);
    const relatedLesson = lessonByCategory.get(canonCat) || 'les-1-arch';
    insertPuzzleIgnore.run(
      p.id,
      p.code,
      p.topic,
      p.subtopic,
      p.stageOrder,
      p.difficulty,
      p.category,
      p.challengeType,
      p.title,
      p.description,
      p.learningObjective,
      10,
      p.artifact ?? null,
      null,
      p.options ? JSON.stringify(p.options) : null,
      p.inputPlaceholder ?? null,
      JSON.stringify(p.hints),
      JSON.stringify(p.acceptedAnswers),
      p.solutionExplanation,
      JSON.stringify([p.solutionExplanation]),
      p.xpReward,
      p.isCtf ? 1 : 0,
      p.isDaily ? 1 : 0,
      0,
      0,
      JSON.stringify(p.relatedIds),
      relatedLesson,
      p.relatedIds[0] || null,
      0,
      p.isPublished ? 1 : 0,
      now,
    );
  }

  for (const p of PACK_100_PUZZLES) {
    insertPuzzleIgnore.run(
      p.id,
      p.code,
      p.topic,
      p.subtopic,
      p.stageOrder,
      p.difficulty,
      p.category,
      p.challengeType,
      p.title,
      p.description,
      p.learningObjective,
      p.estimatedMinutes,
      p.artifact ?? null,
      p.terminalSim ? JSON.stringify(p.terminalSim) : null,
      p.options ? JSON.stringify(p.options) : null,
      p.inputPlaceholder ?? null,
      JSON.stringify(p.hints),
      JSON.stringify(p.acceptedAnswers),
      p.solutionExplanation,
      JSON.stringify(p.stepByStepSolution),
      p.xpReward,
      p.isCtf ? 1 : 0,
      p.isDaily ? 1 : 0,
      p.isWeekly ? 1 : 0,
      p.isTimed ? 1 : 0,
      JSON.stringify(p.relatedIds),
      p.relatedLessonId,
      p.nextPuzzleId ?? null,
      0,
      p.isPublished ? 1 : 0,
      now,
    );
  }

  // Backfill step_by_step_json and related_lesson_id for existing pre-upgrade DB rows
  const legacyRows = db
    .prepare("SELECT id, category, solution_explanation, step_by_step_json, related_lesson_id FROM puzzles WHERE related_lesson_id IS NULL OR step_by_step_json = '[]'")
    .all() as { id: string; category: string; solution_explanation: string; step_by_step_json: string; related_lesson_id: string | null }[];
  const updateLegacyMeta = db.prepare('UPDATE puzzles SET related_lesson_id = ?, step_by_step_json = ? WHERE id = ?');
  const packMap = new Map(PACK_100_PUZZLES.map((p) => [p.id, p]));
  for (const row of legacyRows) {
    const packItem = packMap.get(row.id);
    const canonCat = canonicalizeCategory(row.category, row.id);
    const lessonId = packItem?.relatedLessonId || row.related_lesson_id || lessonByCategory.get(canonCat) || 'les-1-arch';
    const steps = packItem?.stepByStepSolution || [row.solution_explanation];
    updateLegacyMeta.run(lessonId, JSON.stringify(steps), row.id);
  }

  const examCount = Number((db.prepare('SELECT COUNT(*) as c FROM exams').get() as { c: number }).c);
  if (examCount === 0) {
    const insertExam = db.prepare(`
      INSERT INTO exams (id, title, description, scope_type, stage_order, topic_id, time_limit_minutes, passing_score_percent, xp_reward, questions_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ex of SEED_EXAMS) {
      insertExam.run(
        ex.id,
        ex.title,
        ex.description,
        ex.scopeType,
        ex.stageOrder ?? null,
        ex.topicId ?? null,
        ex.timeLimitMinutes,
        ex.passingScorePercent,
        ex.xpReward,
        JSON.stringify(ex.questions),
        ex.isPublished ? 1 : 0,
      );
    }
  }

  const insertBadgeIgnore = db.prepare(`
    INSERT OR IGNORE INTO badges (id, title, description, criteria, tier, xp_bonus)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const b of SEED_BADGES) {
    insertBadgeIgnore.run(b.id, b.title, b.description, b.criteria, b.tier, b.xpBonus);
  }

  const annCount = Number((db.prepare('SELECT COUNT(*) as c FROM announcements').get() as { c: number }).c);
  if (annCount === 0) {
    const insertAnn = db.prepare(`
      INSERT INTO announcements (id, title, body, category, created_at, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const a of SEED_ANNOUNCEMENTS) {
      insertAnn.run(a.id, a.title, a.body, a.category, a.createdAt, a.isActive ? 1 : 0);
    }
  }

  const aiRow = db.prepare('SELECT id FROM ai_config WHERE id = ?').get('default');
  if (!aiRow) {
    db.prepare(`
      INSERT INTO ai_config (id, model, thinking_level, hint_first_mode, custom_system_directive)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'default',
      'gemini-4-hydrogen',
      'medium',
      1,
      'Always emphasize ethical authorization, defensive root causes, and clear step-by-step reasoning.',
    );
  }
}
