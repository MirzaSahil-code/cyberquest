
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

const safeParse = (value, fallback = []) => {
  try {
    return JSON.parse(value || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
};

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
        lessonId => completed.includes(lessonId)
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

      // XP milestones are the unlock requirement. Admin-granted XP
      // must immediately unlock every stage whose XP threshold is met.
      if (xp >= Number(stage.required_xp_to_unlock || 0)) {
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

  const user = await env.cyberquest.prepare(
    "SELECT id, email, name, role, is_blocked FROM users WHERE id = ?"
  ).bind(token.uid).first();
  return user && !Number(user.is_blocked || 0) ? user : null;
}

const CANONICAL_CATEGORIES = [
  {
    category: "Computer Fundamentals",
    stageOrder: 1,
    description: "CPU registers, memory layout, binary/hex math, filesystems, and core OS concepts.",
    relatedLessonId: "les-1-arch",
  },
  {
    category: "Networking",
    stageOrder: 2,
    description: "OSI/TCP-IP traffic, DNS/DHCP telemetry, subnetting, firewalls, and packet inspection.",
    relatedLessonId: "les-2-net",
  },
  {
    category: "Linux and Windows",
    stageOrder: 3,
    description: "POSIX permissions, shell simulations, PowerShell auditing, and privilege boundaries.",
    relatedLessonId: "les-3-os",
  },
  {
    category: "Python and Scripting",
    stageOrder: 4,
    description: "Code security review, regex parsing, unsafe deserialization, and defensive automation.",
    relatedLessonId: "les-4-code",
  },
  {
    category: "Web Application Security",
    stageOrder: 5,
    description: "SQLi, XSS, CSRF, SSRF, IDOR, session hardening, and modern API vulnerabilities.",
    relatedLessonId: "les-5-web",
  },
  {
    category: "Ethical Hacking",
    stageOrder: 6,
    description: "Reconnaissance, Nmap service enumeration, lab privilege paths, and scope governance.",
    relatedLessonId: "les-6-pentest",
  },
  {
    category: "Cryptography",
    stageOrder: 7,
    description: "Symmetric/asymmetric primitives, XOR, hashes, TLS 1.3, PKI, and nonce hygiene.",
    relatedLessonId: "les-7-crypto",
  },
  {
    category: "Digital Forensics",
    stageOrder: 8,
    description: "Magic bytes, auth/SIEM logs, memory forensics, timelines, and evidence integrity.",
    relatedLessonId: "les-8-dfir",
  },
  {
    category: "Malware Analysis",
    stageOrder: 9,
    description: "PE/ELF headers, API import tables, entropy packing, deobfuscation, and YARA rules.",
    relatedLessonId: "les-9-malware",
  },
  {
    category: "Advanced Cybersecurity and CTF",
    stageOrder: 10,
    description: "Cloud IAM escalation, Kubernetes hardening, Active Directory, and multi-stage CTFs.",
    relatedLessonId: "les-10-master",
  },
];

function canonicalizeCategory(rawCategory, id = "") {
  const map = {
    "Computer Fundamentals": "Computer Fundamentals",
    Networking: "Networking",
    "Linux and Windows": "Linux and Windows",
    Linux: "Linux and Windows",
    "Python and Scripting": "Python and Scripting",
    Programming: "Python and Scripting",
    "Web Application Security": "Web Application Security",
    "Web security": "Web Application Security",
    "Ethical Hacking": "Ethical Hacking",
    "Ethical hacking": "Ethical Hacking",
    Cryptography: "Cryptography",
    "Digital Forensics": "Digital Forensics",
    "Digital forensics": "Digital Forensics",
    "Malware Analysis": "Malware Analysis",
    "Malware analysis": "Malware Analysis",
    "Reverse engineering": "Malware Analysis",
    "Advanced Cybersecurity and CTF": "Advanced Cybersecurity and CTF",
    "Cloud security": "Advanced Cybersecurity and CTF",
    "CTF challenges": "Advanced Cybersecurity and CTF",
  };

  if (id === "puz-ctf-01") return "Web Application Security";
  if (id === "puz-ctf-02") return "Digital Forensics";
  if (id === "puz-ctf-03") return "Cryptography";
  if (id === "puz-ctf-04") return "Malware Analysis";

  return map[rawCategory] || rawCategory;
}

function getRequiredXpForPuzzle(difficulty) {
  const requirements = {
    Beginner: 0,
    Easy: 0,
    Intermediate: 300,
    Advanced: 1000,
    Expert: 1500,
    Master: 2200,
  };

  return requirements[difficulty] ?? 0;
}

function isPuzzleUnlocked(userXp, userRole, difficulty) {
  if (userRole === "admin") return true;
  return userXp >= getRequiredXpForPuzzle(difficulty);
}

function computeAdjustedXp(baseXp, hintsRevealed) {
  const clampedHints = Math.max(0, Math.min(3, hintsRevealed));
  const multiplier = Math.max(0.7, 1 - 0.1 * clampedHints);
  return Math.max(1, Math.round(baseXp * multiplier));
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
        "SELECT id, password_hash, role, is_blocked FROM users WHERE email = ?"
      ).bind(email).first();

      if (
        !user ||
        Number(user.is_blocked || 0) ||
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

    // =========================================================
    // CURRICULUM API
    // =========================================================

    if (method === "GET" && path === "/api/curriculum") {
      const [
        stagesResult,
        lessonsResult,
        badgesResult,
        announcementsResult,
        puzzleCount,
        examCount,
      ] = await Promise.all([
        db.prepare(
          "SELECT * FROM stages WHERE is_published = 1 ORDER BY stage_order ASC"
        ).all(),

        db.prepare(
          "SELECT content_json, is_published FROM lessons WHERE is_published = 1 ORDER BY stage_order ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM badges ORDER BY xp_bonus ASC"
        ).all(),

        db.prepare(
          "SELECT * FROM announcements WHERE is_active = 1 ORDER BY created_at DESC LIMIT 6"
        ).all(),

        db.prepare(
          "SELECT COUNT(*) AS c FROM puzzles WHERE is_published = 1"
        ).first(),

        db.prepare(
          "SELECT COUNT(*) AS c FROM exams WHERE is_published = 1"
        ).first(),
      ]);

      const stages = (stagesResult.results || []).map(s => ({
        id: String(s.id),
        order: Number(s.stage_order),
        title: String(s.title || ""),
        subtitle: String(s.subtitle || ""),
        description: String(s.description || ""),
        requiredXpToUnlock: Number(s.required_xp_to_unlock || 0),
        requiredLessonsFromPrevStage: Number(
          s.required_lessons_from_prev_stage || 0
        ),
        topics: safeParse(s.topics_json, []),
        isPublished: Boolean(s.is_published),
      }));

      const lessons = (lessonsResult.results || []).map(l =>
        safeParse(l.content_json, {})
      );

      const badges = (badgesResult.results || []).map(b => ({
        id: String(b.id),
        title: String(b.title || ""),
        description: String(b.description || ""),
        criteria: String(b.criteria || ""),
        tier: String(b.tier || ""),
        xpBonus: Number(b.xp_bonus || 0),
      }));

      const announcements = (
        announcementsResult.results || []
      ).map(a => ({
        id: String(a.id),
        title: String(a.title || ""),
        body: String(a.body || ""),
        category: String(a.category || ""),
        createdAt: String(a.created_at || ""),
        isActive: Boolean(a.is_active),
      }));

      return json({
        stages,
        lessons,
        badges,
        announcements,
        stats: {
          totalStages: stages.length,
          totalLessons: lessons.length,
          totalPuzzles: Number(puzzleCount?.c || 0),
          totalExams: Number(examCount?.c || 0),
        },
      });
    }

    // =========================================================
    // PUZZLES API
    // =========================================================

    if (method === "GET" && path === "/api/puzzles") {
      const user = await getUser(request, env);
      const userId = user?.id || null;
      const userRole = user?.role;

      let userXp = 0;
      let solvedSet = new Set();
      let hintsMap = new Map();

      if (userId) {
        const userRow = await db.prepare(
          "SELECT xp FROM users WHERE id = ?"
        ).bind(userId).first();

        userXp = Number(userRow?.xp || 0);

        const [solvesResult, hintsResult] = await Promise.all([
          db.prepare(
            "SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?"
          ).bind(userId).all(),

          db.prepare(
            "SELECT puzzle_id, hints_revealed FROM puzzle_hints_used WHERE user_id = ?"
          ).bind(userId).all(),
        ]);

        solvedSet = new Set(
          (solvesResult.results || []).map(r => String(r.puzzle_id))
        );

        hintsMap = new Map(
          (hintsResult.results || []).map(r => [
            String(r.puzzle_id),
            Number(r.hints_revealed || 0),
          ])
        );
      }

      const puzzlesResult = await db.prepare(
        "SELECT * FROM puzzles WHERE is_published = 1 ORDER BY stage_order ASC, code ASC"
      ).all();

      const puzzles = (puzzlesResult.results || []).map(p => {
        const id = String(p.id);
        const difficulty = String(p.difficulty || "Beginner");
        const solved = solvedSet.has(id);
        const isAdmin = userRole === "admin";
        const hintsRevealed = hintsMap.get(id) || 0;
        const allHints = safeParse(p.hints_json, []);

        const visibleHints = isAdmin || solved
          ? allHints
          : allHints.slice(0, hintsRevealed);

        const baseXp = Number(p.xp_reward || 0);

        const result = {
          id,
          code: String(p.code || ""),
          topic: String(p.topic || ""),
          subtopic: String(p.subtopic || ""),
          stageOrder: Number(p.stage_order || 1),
          difficulty,
          category: String(p.category || ""),
          canonicalCategory: canonicalizeCategory(
            String(p.category || ""),
            id
          ),
          challengeType: String(p.challenge_type || ""),
          title: String(p.title || ""),
          description: String(p.description || ""),
          learningObjective: String(p.learning_objective || ""),
          estimatedMinutes: Number(p.estimated_minutes || 10),
          artifact: p.artifact || "",
          terminalSim: safeParse(p.terminal_sim_json, null),
          options: safeParse(p.options_json, undefined),
          inputPlaceholder: p.input_placeholder || undefined,
          hints: visibleHints,
          totalHints: allHints.length,
          hintsUsedByUser: hintsRevealed,
          xpReward: baseXp,
          adjustedXpReward: computeAdjustedXp(
            baseXp,
            hintsRevealed
          ),
          isCtf: Boolean(p.is_ctf),
          isDaily: Boolean(p.is_daily),
          isWeekly: Boolean(p.is_weekly),
          isTimed: Boolean(p.is_timed),
          relatedIds: safeParse(p.related_ids_json, []),
          relatedLessonId: p.related_lesson_id || undefined,
          nextPuzzleId: p.next_puzzle_id || undefined,
          solveCount: Number(p.solve_count || 0),
          isPublished: Boolean(p.is_published),
          isUnlocked: isPuzzleUnlocked(
            userXp,
            userRole,
            difficulty
          ),
          requiredXpToUnlock: getRequiredXpForPuzzle(difficulty),
          solvedByUser: solved,
        };

        if (solved || isAdmin) {
          result.solutionExplanation = String(
            p.solution_explanation || ""
          );

          result.stepByStepSolution = safeParse(
            p.step_by_step_json,
            []
          );
        }

        return result;
      });

      const categories = CANONICAL_CATEGORIES.map(meta => {
        const categoryPuzzles = puzzles.filter(
          p => p.canonicalCategory === meta.category
        );

        const solvedPuzzles = categoryPuzzles.filter(
          p => p.solvedByUser
        ).length;

        const unlockedPuzzles = categoryPuzzles.filter(
          p => p.isUnlocked
        ).length;

        const difficultyBreakdown = {
          Beginner: 0,
          Intermediate: 0,
          Advanced: 0,
          Master: 0,
        };

        for (const puzzle of categoryPuzzles) {
          if (
            Object.prototype.hasOwnProperty.call(
              difficultyBreakdown,
              puzzle.difficulty
            )
          ) {
            difficultyBreakdown[puzzle.difficulty]++;
          }
        }

        return {
          category: meta.category,
          stageOrder: meta.stageOrder,
          description: meta.description,
          totalPuzzles: categoryPuzzles.length,
          solvedPuzzles,
          unlockedPuzzles,
          masteryPercent: categoryPuzzles.length
            ? Math.round(
                solvedPuzzles / categoryPuzzles.length * 100
              )
            : 0,
          difficultyBreakdown,
          relatedLessonId: meta.relatedLessonId,
        };
      });

      let attempts = [];

      if (userId) {
        const attemptsResult = await db.prepare(`
          SELECT
            pa.id,
            pa.puzzle_id,
            p.code AS puzzle_code,
            p.title AS puzzle_title,
            p.category,
            p.difficulty,
            pa.is_correct,
            pa.hints_used,
            pa.xp_awarded,
            pa.elapsed_seconds,
            pa.created_at
          FROM puzzle_attempts pa
          JOIN puzzles p ON p.id = pa.puzzle_id
          WHERE pa.user_id = ?
          ORDER BY pa.created_at DESC
          LIMIT 40
        `).bind(userId).all();

        attempts = (attemptsResult.results || []).map(a => ({
          id: String(a.id),
          puzzleId: String(a.puzzle_id),
          puzzleCode: String(a.puzzle_code || ""),
          puzzleTitle: String(a.puzzle_title || ""),
          category: canonicalizeCategory(
            String(a.category || ""),
            String(a.puzzle_id)
          ),
          difficulty: String(a.difficulty || ""),
          isCorrect: Boolean(a.is_correct),
          hintsUsed: Number(a.hints_used || 0),
          xpAwarded: Number(a.xp_awarded || 0),
          elapsedSeconds: Number(a.elapsed_seconds || 0),
          createdAt: String(a.created_at || ""),
        }));
      }

      return json({
        puzzles,
        categories,
        attempts,
      });
    }

    // =========================================================
    // EXAMS API
    // =========================================================

    if (method === "GET" && path === "/api/exams") {
      const user = await getUser(request, env);

      const examsResult = await db.prepare(
        "SELECT * FROM exams WHERE is_published = 1 ORDER BY stage_order ASC"
      ).all();

      const exams = (examsResult.results || []).map(ex => {
        const rawQuestions = safeParse(ex.questions_json, []);

        const questions = rawQuestions.map(q => {
          const {
            correctIndex,
            explanation,
            ...publicQuestion
          } = q;

          return publicQuestion;
        });

        for (let i = questions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [questions[i], questions[j]] = [
            questions[j],
            questions[i],
          ];
        }

        return {
          id: String(ex.id),
          title: String(ex.title || ""),
          description: String(ex.description || ""),
          scopeType: String(ex.scope_type || ""),
          stageOrder: ex.stage_order == null
            ? 1
            : Number(ex.stage_order),
          topicId: ex.topic_id || undefined,
          timeLimitMinutes: Number(ex.time_limit_minutes || 0),
          passingScorePercent: Number(
            ex.passing_score_percent || 0
          ),
          xpReward: Number(ex.xp_reward || 0),
          questionCount: questions.length,
          questions,
          isPublished: Boolean(ex.is_published),
        };
      });

      let results = [];

      if (user?.id) {
        const resultsResult = await db.prepare(`
          SELECT
            er.id,
            er.exam_id,
            e.title AS exam_title,
            er.user_id,
            er.score_percent,
            er.correct_count,
            er.total_questions,
            er.passed,
            er.xp_awarded,
            er.duration_seconds,
            er.created_at
          FROM exam_results er
          JOIN exams e ON e.id = er.exam_id
          WHERE er.user_id = ?
          ORDER BY er.created_at DESC
          LIMIT 25
        `).bind(user.id).all();

        results = (resultsResult.results || []).map(r => ({
          id: String(r.id),
          examId: String(r.exam_id),
          examTitle: String(r.exam_title || ""),
          userId: String(r.user_id),
          scorePercent: Number(r.score_percent || 0),
          correctCount: Number(r.correct_count || 0),
          totalQuestions: Number(r.total_questions || 0),
          passed: Boolean(r.passed),
          xpAwarded: Number(r.xp_awarded || 0),
          durationSeconds: Number(r.duration_seconds || 0),
          createdAt: String(r.created_at || ""),
        }));
      }

      return json({
        exams,
        results,
      });
    }

    // =========================================================

    // Only the original account owner may create additional administrators.
    if (method === "POST" && path === "/api/admin/admins") {
      const actor = await getUser(request, env);

      if (!actor) {
        return json({ error: "Authentication required. Please sign in." }, 401);
      }

      if (actor.role !== "admin" || actor.id !== "adm_34a04278-9ff") {
        return json({ error: "Only the CyberQuest owner can create administrators." }, 403);
      }

      const body = await request.json();
      const email = clean(body.email, 160).toLowerCase();
      const name = clean(body.name, 80);
      const password = typeof body.password === "string" ? body.password : "";

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || password.length < 12) {
        return json({
          error: "Enter a valid email, name, and password with at least 12 characters."
        }, 400);
      }

      const existing = await db.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) {
        return json({ error: "An account with this email already exists." }, 409);
      }

      const id = `adm_${crypto.randomUUID().slice(0, 12)}`;
      const handle = `admin_${id.slice(-6)}`;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      await db.prepare(`
        INSERT INTO users
        (id, email, name, handle, password_hash, role, xp,
         weekly_xp, streak, last_active_date, created_at)
        VALUES (?, ?, ?, ?, ?, 'admin', 0, 0, 1, ?, ?)
      `).bind(
        id, email, name, handle, passwordHash, now.slice(0, 10), now
      ).run();

      return json({
        ok: true,
        message: "Administrator account created. They can now sign in from Admin Login.",
        admin: { id, email, name, handle, role: "admin" }
      }, 201);
    }


    // Super Admin-only user management. The fixed owner account cannot be modified.
    const adminUserMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (adminUserMatch) {
      const actor = await getUser(request, env);
      if (!actor) return json({ error: "Authentication required. Please sign in." }, 401);
      if (actor.role !== "admin" || actor.id !== "adm_34a04278-9ff") {
        return json({ error: "Only the Super Admin can manage user accounts." }, 403);
      }

      const targetId = decodeURIComponent(adminUserMatch[1]);
      if (targetId === "adm_34a04278-9ff") {
        return json({ error: "The Super Admin account is protected." }, 403);
      }
      const target = await db.prepare("SELECT id FROM users WHERE id = ?").bind(targetId).first();
      if (!target) return json({ error: "Account not found." }, 404);

      if (method === "DELETE") {
        const statements = [
          "DELETE FROM lesson_completions WHERE user_id = ?",
          "DELETE FROM puzzle_solves WHERE user_id = ?",
          "DELETE FROM puzzle_hints_used WHERE user_id = ?",
          "DELETE FROM puzzle_attempts WHERE user_id = ?",
          "DELETE FROM lab_completions WHERE user_id = ?",
          "DELETE FROM exam_results WHERE user_id = ?",
          "DELETE FROM notes WHERE user_id = ?",
          "DELETE FROM users WHERE id = ?"
        ];
        await db.batch(statements.map(sql => db.prepare(sql).bind(targetId)));
        return json({ ok: true, message: "User account and associated records deleted." });
      }

      if (method !== "PUT") return json({ error: "Method not allowed." }, 405);
      const body = await request.json();
      const action = clean(body.action, 32);

      if (action === "block" || action === "unblock") {
        await db.prepare("UPDATE users SET is_blocked = ? WHERE id = ?")
          .bind(action === "block" ? 1 : 0, targetId).run();
        return json({ ok: true, message: action === "block" ? "User blocked." : "User unblocked." });
      }

      if (action === "edit") {
        const name = clean(body.name, 80);
        const email = clean(body.email, 160).toLowerCase();
        if (!name || !email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
          return json({ error: "Enter a valid name and email address." }, 400);
        }
        const duplicate = await db.prepare("SELECT id FROM users WHERE email = ? AND id != ?")
          .bind(email, targetId).first();
        if (duplicate) return json({ error: "That email address is already in use." }, 409);
        await db.prepare("UPDATE users SET name = ?, email = ? WHERE id = ?")
          .bind(name, email, targetId).run();
        return json({ ok: true, message: "User details updated." });
      }

      if (action === "password") {
        const password = typeof body.password === "string" ? body.password : "";
        if (password.length < 12) return json({ error: "New password must be at least 12 characters." }, 400);
        const passwordHash = await hashPassword(password);
        await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
          .bind(passwordHash, targetId).run();
        return json({ ok: true, message: "User password reset successfully." });
      }

      if (action === "progress-reset") {
        const statements = [
          "DELETE FROM lesson_completions WHERE user_id = ?",
          "DELETE FROM puzzle_solves WHERE user_id = ?",
          "DELETE FROM puzzle_hints_used WHERE user_id = ?",
          "DELETE FROM puzzle_attempts WHERE user_id = ?",
          "DELETE FROM lab_completions WHERE user_id = ?",
          "DELETE FROM exam_results WHERE user_id = ?",
          "UPDATE users SET xp = 0, weekly_xp = 0, streak = 1, learning_minutes = 0, total_attempts = 0, correct_attempts = 0, earned_badges = '[]' WHERE id = ?"
        ];
        await db.batch(statements.map(sql => db.prepare(sql).bind(targetId)));
        return json({ ok: true, message: "User learning progress reset." });
      }

      if (action === "role" || action === "xp") {
        const current = await db.prepare("SELECT role, xp FROM users WHERE id = ?").bind(targetId).first();
        const role = action === "role" ? (body.role === "admin" ? "admin" : "student") : String(current.role);
        const xp = action === "xp" ? Math.max(0, Math.min(10000000, Math.floor(Number(body.xp) || 0))) : Number(current.xp || 0);
        await db.prepare("UPDATE users SET role = ?, xp = ? WHERE id = ?")
          .bind(role, xp, targetId).run();
        return json({ ok: true, message: "User account updated.", user: { id: targetId, role, xp } });
      }

      return json({ error: "Unknown user management action." }, 400);
    }

    // ADMIN OVERVIEW API
    // =========================================================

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
          learning_minutes,created_at,is_blocked
          FROM users ORDER BY created_at DESC LIMIT 500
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
        isBlocked: Boolean(u.is_blocked),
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
