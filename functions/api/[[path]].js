
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });

const encode = (bytes) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const decode = (s) =>
  Uint8Array.from(
    atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)),
    c => c.charCodeAt(0)
  );

const clean = (v, max = 160) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

function safeEqual(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);

  if (x.length !== y.length) return false;

  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    diff |= x[i] ^ y[i];
  }
  return diff === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    key,
    256
  );

  return `pbkdf2$100000$${encode(salt)}$${encode(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  try {
    const [algorithm, iterations, saltText, hashText] = stored.split("$");
    if (algorithm !== "pbkdf2") return false;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );

    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: decode(saltText),
        iterations: Number(iterations),
        hash: "SHA-256",
      },
      key,
      256
    );

    const actual = new Uint8Array(bits);
    const expected = decode(hashText);

    if (actual.length !== expected.length) return false;

    let diff = 0;
    for (let i = 0; i < actual.length; i++) {
      diff |= actual[i] ^ expected[i];
    }

    return diff === 0;
  } catch {
    return false;
  }
}

async function signToken(uid, role, secret) {
  const payload = encode(
    new TextEncoder().encode(
      JSON.stringify({
        uid,
        role,
        exp: Math.floor(Date.now() / 1000) + 604800,
      })
    )
  );

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );

  return `${payload}.${encode(new Uint8Array(signature))}`;
}

async function verifyToken(token, secret) {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      decode(signature),
      new TextEncoder().encode(payload)
    );

    if (!valid) return null;

    const data = JSON.parse(
      new TextDecoder().decode(decode(payload))
    );

    if (!data.uid || !["student", "admin"].includes(data.role)) {
      return null;
    }

    if (
      typeof data.exp !== "number" ||
      data.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

async function profile(db, id) {
  const user = await db.prepare(
    "SELECT * FROM users WHERE id = ?"
  ).bind(id).first();

  if (!user) return null;

  const xp = Number(user.xp || 0);
  const level = Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);

  let rankTitle = "Zero-Day Initiate";

  if (level >= 15) rankTitle = "Principal Security Architect";
  else if (level >= 11) rankTitle = "Master Cyber Operator";
  else if (level >= 8) rankTitle = "Senior Threat Researcher";
  else if (level >= 5) rankTitle = "Penetration Specialist";
  else if (level >= 3) rankTitle = "Security Analyst";
  else if (level >= 2) rankTitle = "Network Apprentice";

  const lessons = await db.prepare(
    "SELECT lesson_id FROM lesson_completions WHERE user_id = ?"
  ).bind(id).all();

  const puzzles = await db.prepare(
    "SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?"
  ).bind(id).all();

  const stages = await db.prepare(
    `SELECT stage_order, required_xp_to_unlock,
     required_lessons_from_prev_stage
     FROM stages ORDER BY stage_order`
  ).all();

  const completed = (lessons.results || []).map(
    r => String(r.lesson_id)
  );

  let unlockedStageOrder = user.role === "admin" ? 10 : 1;

  if (user.role !== "admin") {
    for (const stage of stages.results || []) {
      if (Number(stage.stage_order) === 1) continue;

      const previous = await db.prepare(
        "SELECT id FROM lessons WHERE stage_order = ?"
      ).bind(Number(stage.stage_order) - 1).all();

      const previousIds = (previous.results || []).map(
        r => String(r.id)
      );

      const count = previousIds.filter(
        id => completed.includes(id)
      ).length;

      const exam = await db.prepare(
        `SELECT COUNT(*) AS c FROM exam_results er
         JOIN exams e ON e.id = er.exam_id
         WHERE er.user_id = ? AND e.stage_order = ?
         AND er.passed = 1`
      ).bind(id, Number(stage.stage_order) - 1).first();

      const meetsLessons =
        previousIds.length === 0 ||
        count >= Number(stage.required_lessons_from_prev_stage || 0) ||
        Number(exam?.c || 0) > 0;

      if (
        xp >= Number(stage.required_xp_to_unlock || 0) &&
        meetsLessons
      ) {
        unlockedStageOrder = Number(stage.stage_order);
      } else {
        break;
      }
    }
  }

  const totalAttempts = Number(user.total_attempts || 0);
  const correctAttempts = Number(user.correct_attempts || 0);

  let earnedBadges = [];

  try {
    earnedBadges = JSON.parse(user.earned_badges || "[]");
  } catch {}

  return {
    id: String(user.id),
    email: String(user.email),
    name: String(user.name),
    handle: String(user.handle || ""),
    role: String(user.role),
    xp,
    level,
    rankTitle,
    streak: Number(user.streak || 1),
    learningMinutes: Number(user.learning_minutes || 0),
    accuracyRate: totalAttempts
      ? Math.round(correctAttempts / totalAttempts * 100)
      : 100,
    totalAttempts,
    correctAttempts,
    completedLessonIds: completed,
    solvedPuzzleIds: (puzzles.results || []).map(
      r => String(r.puzzle_id)
    ),
    earnedBadges,
    unlockedStageOrder,
    createdAt: String(user.created_at),
  };
}

async function getUser(request, env) {
  const header = request.headers.get("Authorization") || "";

  if (!header.startsWith("Bearer ")) return null;

  const token = await verifyToken(
    header.slice(7).trim(),
    env.SESSION_SECRET
  );

  if (!token) return null;

  return await env.cyberquest.prepare(
    "SELECT id, email, name, role FROM users WHERE id = ?"
  ).bind(token.uid).first();
}

export async function onRequest({ request, env }) {
  try {
    const db = env.cyberquest;
    const secret = env.SESSION_SECRET;

    if (!db) {
      return json({
        error: "CyberQuest D1 binding is missing.",
      }, 500);
    }

    if (!secret || secret.length < 16) {
      return json({
        error: "Configure SESSION_SECRET with at least 16 characters.",
      }, 500);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    if (method === "GET" && path === "/api/backend-status") {
      const row = await db.prepare(
        "SELECT COUNT(*) AS total FROM users"
      ).first();

      return json({
        ok: true,
        database: "cyberquest",
        users: Number(row.total),
      });
    }

    if (method === "GET" && path === "/api/auth/bootstrap-status") {
      const row = await db.prepare(
        "SELECT COUNT(*) AS c FROM users WHERE role = 'admin'"
      ).first();

      return json({
        adminExists: Number(row.c) > 0,
        envPasscodeConfigured: Boolean(env.ADMIN_PASSCODE),
      });
    }

    if (method === "POST" && path === "/api/auth/register") {
      const body = await request.json();

      const email = clean(body.email).toLowerCase();
      const name = clean(body.name, 80);
      const password =
        typeof body.password === "string" ? body.password : "";

      const handleInput = clean(body.handle, 40)
        .replace(/[^a-zA-Z0-9_-]/g, "");

      if (
        !email ||
        !email.includes("@") ||
        !name ||
        password.length < 8
      ) {
        return json({
          error: "Valid email, name, and password (8+ characters) are required.",
        }, 400);
      }

      const existing = await db.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) {
        return json({
          error: "An account with this email already exists.",
        }, 409);
      }

      const id = `usr_${crypto.randomUUID().slice(0, 12)}`;

      const handle = handleInput ||
        `${name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "operator"}_${id.slice(-4)}`;

      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      await db.prepare(`
        INSERT INTO users
        (id, email, name, handle, password_hash, role, xp,
         weekly_xp, streak, last_active_date, created_at)
        VALUES (?, ?, ?, ?, ?, 'student', 0, 0, 1, ?, ?)
      `).bind(
        id,
        email,
        name,
        handle,
        passwordHash,
        now.slice(0, 10),
        now
      ).run();

      const token = await signToken(id, "student", secret);

      return json({
        token,
        user: await profile(db, id),
      }, 201);
    }

    if (method === "POST" && path === "/api/auth/claim-admin") {
      const body = await request.json();

      const admin = await db.prepare(
        "SELECT COUNT(*) AS c FROM users WHERE role = 'admin'"
      ).first();

      if (Number(admin.c) > 0) {
        return json({
          error: "Administrator account has already been claimed. Sign in with your admin credentials.",
        }, 403);
      }

      const email = clean(body.email).toLowerCase();
      const name = clean(body.name, 80) || "Platform Administrator";
      const password =
        typeof body.password === "string" ? body.password : "";
      const passcode =
        typeof body.passcode === "string" ? body.passcode : "";

      if (env.ADMIN_PASSCODE && passcode !== env.ADMIN_PASSCODE) {
        return json({
          error: "Invalid server administrator passcode.",
        }, 403);
      }

      if (
        !email ||
        !email.includes("@") ||
        password.length < 8
      ) {
        return json({
          error: "Valid admin email and password (8+ characters) are required.",
        }, 400);
      }

      const existing = await db.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) {
        return json({
          error: "This email is already registered. Use a distinct admin email.",
        }, 409);
      }

      const id = `adm_${crypto.randomUUID().slice(0, 12)}`;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      await db.prepare(`
        INSERT INTO users
        (id, email, name, handle, password_hash, role, xp,
         weekly_xp, streak, last_active_date, created_at)
        VALUES (?, ?, ?, ?, ?, 'admin', 3000, 0, 1, ?, ?)
      `).bind(
        id,
        email,
        name,
        "cq_admin",
        passwordHash,
        now.slice(0, 10),
        now
      ).run();

      const token = await signToken(id, "admin", secret);

      return json({
        token,
        user: await profile(db, id),
      }, 201);
    }

    if (method === "POST" && path === "/api/auth/login") {
      const body = await request.json();

      const email = clean(body.email).toLowerCase();
      const password =
        typeof body.password === "string" ? body.password : "";

      if (!email || !password) {
        return json({
          error: "Email and password are required.",
        }, 400);
      }

      const user = await db.prepare(
        "SELECT id, password_hash, role FROM users WHERE email = ?"
      ).bind(email).first();

      if (
        !user ||
        !(await verifyPassword(password, user.password_hash))
      ) {
        return json({
          error: "Invalid email or password.",
        }, 401);
      }

      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const yesterday = new Date(
        Date.now() - 86400000
      ).toISOString().slice(0, 10);

      const activity = await db.prepare(
        "SELECT streak, last_active_date FROM users WHERE id = ?"
      ).bind(user.id).first();

      if (activity && activity.last_active_date !== today) {
        const streak = activity.last_active_date === yesterday
          ? Number(activity.streak || 1) + 1
          : 1;

        await db.prepare(
          "UPDATE users SET streak = ?, last_active_date = ? WHERE id = ?"
        ).bind(streak, today, user.id).run();
      }

      const token = await signToken(user.id, user.role, secret);

      return json({
        token,
        user: await profile(db, user.id),
      });
    }

    if (method === "GET" && path === "/api/auth/me") {
      const user = await getUser(request, env);

      if (!user) {
        return json({
          error: "Authentication required. Please sign in.",
        }, 401);
      }

      return json({
        user: await profile(db, user.id),
      });
    }

    // TEMPORARY ADMIN PASSWORD RESET
    if (
      method === "POST" &&
      path === "/api/auth/reset-admin-password"
    ) {
      const resetSecret = env.ADMIN_RESET_SECRET;

      if (!resetSecret || resetSecret.length < 32) {
        return json({
          error: "Admin reset secret is not configured correctly.",
        }, 503);
      }

      const suppliedSecret =
        request.headers.get("X-Admin-Reset-Secret") || "";

      if (!safeEqual(suppliedSecret, resetSecret)) {
        return json({
          error: "Reset authorization failed.",
        }, 403);
      }

      const body = await request.json();

      const newPassword =
        typeof body.newPassword === "string"
          ? body.newPassword
          : "";

      if (newPassword.length < 12 || newPassword.length > 128) {
        return json({
          error: "Password must contain between 12 and 128 characters.",
        }, 400);
      }

      const admins = await db.prepare(
        "SELECT id FROM users WHERE role = 'admin' LIMIT 2"
      ).all();

      if (!admins.results || admins.results.length !== 1) {
        return json({
          error: "Expected exactly one administrator account. No password was changed.",
        }, 409);
      }

      const adminId = admins.results[0].id;
      const passwordHash = await hashPassword(newPassword);

      await db.prepare(
        "UPDATE users SET password_hash = ? WHERE id = ? AND role = 'admin'"
      ).bind(passwordHash, adminId).run();

      return json({
        success: true,
        message: "Admin password updated successfully.",
      });
    }

    if (method === "GET" && path === "/api/admin/overview") {
      const admin = await getUser(request, env);

      if (!admin) {
        return json({
          error: "Authentication required. Please sign in.",
        }, 401);
      }

      if (admin.role !== "admin") {
        return json({
          error: "Administrator privileges required.",
        }, 403);
      }

      const count = async (sql) => {
        const r = await db.prepare(sql).first();
        return Number(r?.c || 0);
      };

      const [
        usersCount,
        solvesCount,
        lessonsCompleted,
        examsTaken,
        examsPassed,
        totalAttempts,
        correctAttempts,
        usersResult,
        stagesResult,
        lessonsResult,
        puzzlesResult,
        examsResult,
        announcementsResult,
        aiConfig
      ] = await Promise.all([
        count("SELECT COUNT(*) AS c FROM users"),
        count("SELECT COUNT(*) AS c FROM puzzle_solves"),
        count("SELECT COUNT(*) AS c FROM lesson_completions"),
        count("SELECT COUNT(*) AS c FROM exam_results"),
        count("SELECT COUNT(*) AS c FROM exam_results WHERE passed = 1"),
        count("SELECT COUNT(*) AS c FROM puzzle_attempts"),
        count("SELECT COUNT(*) AS c FROM puzzle_attempts WHERE is_correct = 1"),

        db.prepare(`
          SELECT id,email,name,handle,role,xp,streak,
          learning_minutes,created_at
          FROM users ORDER BY created_at DESC LIMIT 100
        `).all(),

        db.prepare(
          "SELECT * FROM stages ORDER BY stage_order ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM lessons ORDER BY stage_order ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM puzzles ORDER BY stage_order ASC, code ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM exams ORDER BY stage_order ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM announcements ORDER BY created_at DESC"
        ).all(),

        db.prepare(
          "SELECT * FROM ai_config WHERE id = ?"
        ).bind("default").first()
      ]);

      const attemptStats = await db.prepare(`
        SELECT puzzle_id, COUNT(*) AS attempts,
        SUM(is_correct) AS successes
        FROM puzzle_attempts GROUP BY puzzle_id
      `).all();

      const attemptMap = new Map(
        (attemptStats.results || []).map(r => [
          r.puzzle_id,
          {
            attempts: Number(r.attempts),
            successes: Number(r.successes || 0),
          },
        ])
      );

      const users = (usersResult.results || []).map(u => ({
        id: String(u.id),
        email: String(u.email),
        name: String(u.name),
        handle: String(u.handle || ""),
        role: String(u.role),
        xp: Number(u.xp || 0),
        streak: Number(u.streak || 0),
        learningMinutes: Number(u.learning_minutes || 0),
        createdAt: String(u.created_at),
      }));

      const stages = (stagesResult.results || []).map(s => ({
        id: String(s.id),
        order: Number(s.stage_order),
        title: String(s.title),
        subtitle: String(s.subtitle),
        description: String(s.description),
        requiredXpToUnlock: Number(s.required_xp_to_unlock),
        requiredLessonsFromPrevStage: Number(
          s.required_lessons_from_prev_stage
        ),
        topics: JSON.parse(s.topics_json || "[]"),
        isPublished: Boolean(s.is_published),
      }));

      const lessons = (lessonsResult.results || []).map(l => ({
        ...JSON.parse(l.content_json || "{}"),
        isPublished: Boolean(l.is_published),
      }));

      const puzzles = (puzzlesResult.results || []).map(p => {
        const stats = attemptMap.get(p.id) || {
          attempts: 0,
          successes: 0,
        };

        return {
          id: String(p.id),
          code: String(p.code),
          topic: String(p.topic),
          subtopic: String(p.subtopic),
          stageOrder: Number(p.stage_order),
          difficulty: String(p.difficulty),
          category: String(p.category),
          canonicalCategory: String(p.category),
          challengeType: String(p.challenge_type),
          title: String(p.title),
          description: String(p.description),
          learningObjective: String(p.learning_objective),
          estimatedMinutes: Number(p.estimated_minutes || 10),
          artifact: p.artifact || "",
          options: p.options_json
            ? JSON.parse(p.options_json)
            : undefined,
          inputPlaceholder: p.input_placeholder || undefined,
          xpReward: Number(p.xp_reward),
          isCtf: Boolean(p.is_ctf),
          isDaily: Boolean(p.is_daily),
          isWeekly: Boolean(p.is_weekly),
          isTimed: Boolean(p.is_timed),
          acceptedAnswers: JSON.parse(
            p.accepted_answers_json || "[]"
          ),
          hints: JSON.parse(p.hints_json || "[]"),
          solutionExplanation: String(
            p.solution_explanation || ""
          ),
          stepByStepSolution: JSON.parse(
            p.step_by_step_json || "[]"
          ),
          relatedLessonId: p.related_lesson_id || undefined,
          nextPuzzleId: p.next_puzzle_id || undefined,
          solveCount: Number(p.solve_count || 0),
          attemptCount: stats.attempts,
          accuracyRate: stats.attempts
            ? Math.round(
                stats.successes / stats.attempts * 100
              )
            : 100,
          isPublished: Boolean(p.is_published),
        };
      });

      const exams = (examsResult.results || []).map(ex => ({
        id: String(ex.id),
        title: String(ex.title),
        description: String(ex.description),
        scopeType: String(ex.scope_type),
        stageOrder: ex.stage_order == null
          ? 1
          : Number(ex.stage_order),
        timeLimitMinutes: Number(ex.time_limit_minutes),
        passingScorePercent: Number(ex.passing_score_percent),
        xpReward: Number(ex.xp_reward),
        questions: JSON.parse(ex.questions_json || "[]"),
        isPublished: Boolean(ex.is_published),
      }));

      const announcements = (
        announcementsResult.results || []
      ).map(a => ({
        id: String(a.id),
        title: String(a.title),
        body: String(a.body),
        category: String(a.category),
        createdAt: String(a.created_at),
        isActive: Boolean(a.is_active),
      }));

      return json({
        analytics: {
          usersCount,
          solvesCount,
          lessonsCompleted,
          examsTaken,
          examPassRate: examsTaken
            ? Math.round(examsPassed / examsTaken * 100)
            : 0,
          totalPuzzles: puzzles.length,
          publishedPuzzles: puzzles.filter(
            p => p.isPublished
          ).length,
          puzzleAttemptAccuracy: totalAttempts
            ? Math.round(
                correctAttempts / totalAttempts * 100
              )
            : 100,
        },
        users,
        stages,
        lessons,
        puzzles,
        exams,
        announcements,
        aiConfig: {
          model: String(
            aiConfig?.model || "gemini-4-hydrogen"
          ),
          thinkingLevel: String(
            aiConfig?.thinking_level || "medium"
          ),
          hintFirstMode: Boolean(
            aiConfig?.hint_first_mode ?? 1
          ),
          customSystemDirective: String(
            aiConfig?.custom_system_directive || ""
          ),
        },
      });
    }

    return json({
      error: "This API route has not been migrated yet.",
      path,
      method,
    }, 501);

  } catch (error) {
    console.error("CyberQuest API error:", error);

    return json({
      error: "Internal server error.",
    }, 500);
  }
}
