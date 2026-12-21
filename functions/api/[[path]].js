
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


    // =========================================================
    // MIGRATED STUDENT + ADMIN ROUTES
    // =========================================================
    const requireSignedIn = async () => {
      const actor = await getUser(request, env);
      return actor;
    };
    const updateActivityStreak = async (uid) => {
      const row = await db.prepare("SELECT streak,last_active_date FROM users WHERE id = ?").bind(uid).first();
      if (!row) return;
      const today = new Date().toISOString().slice(0,10);
      if (row.last_active_date === today) return;
      const yesterday = new Date(Date.now()-86400000).toISOString().slice(0,10);
      const next = row.last_active_date === yesterday ? Number(row.streak || 1)+1 : 1;
      await db.prepare("UPDATE users SET streak = ?, last_active_date = ? WHERE id = ?").bind(next,today,uid).run();
    };
    const awardProgressXp = async (uid, extraXp) => {
      const user = await db.prepare("SELECT earned_badges,streak FROM users WHERE id = ?").bind(uid).first();
      if (!user) return [];
      let badges = [];
      try { badges = JSON.parse(user.earned_badges || "[]"); } catch {}
      const owned = new Set(badges);
      const [solves, lessonsDone, passed, solvedRows, published] = await Promise.all([
        db.prepare("SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?").bind(uid).all(),
        db.prepare("SELECT lesson_id FROM lesson_completions WHERE user_id = ?").bind(uid).all(),
        db.prepare("SELECT exam_id FROM exam_results WHERE user_id = ? AND passed = 1").bind(uid).all(),
        db.prepare("SELECT p.category,p.is_ctf FROM puzzle_solves s JOIN puzzles p ON p.id=s.puzzle_id WHERE s.user_id=?").bind(uid).all(),
        db.prepare("SELECT id FROM puzzles WHERE is_published=1").all()
      ]);
      const solvedCount=(solves.results||[]).length, lessonCount=(lessonsDone.results||[]).length;
      const categories=(solvedRows.results||[]).map(x=>String(x.category||""));
      const ctfCount=(solvedRows.results||[]).filter(x=>Number(x.is_ctf)===1).length;
      const passedIds=(passed.results||[]).map(x=>String(x.exam_id));
      const grants=[
        ["badge-first-blood",solvedCount>=1,50],
        ["badge-puzzle-explorer",solvedCount>=10,100],
        ["badge-puzzle-veteran",solvedCount>=25,250],
        ["badge-puzzle-master",solvedCount>=50,500],
        ["badge-centurion",solvedCount>=100,1000],
        ["badge-curriculum-initiate",lessonCount>=3,75],
        ["badge-packet-hawk",categories.filter(x=>/network/i.test(x)).length>=2,120],
        ["badge-appsec-guardian",categories.filter(x=>/web application security|web security/i.test(x)).length>=2,150],
        ["badge-ctf-striker",ctfCount>=3,200],
        ["badge-exam-scholar",passedIds.length>=1,200],
        ["badge-streak-3",Number(user.streak||1)>=3,100],
        ["badge-master-architect",passedIds.includes("exam-master-comprehensive"),500],
        ["badge-category-master",(published.results||[]).length>=10 && solvedCount>=(published.results||[]).length,300]
      ];
      let bonus=0; const newly=[];
      for (const [id,ok,xp] of grants) if (ok && !owned.has(id)) { owned.add(id); newly.push(id); bonus+=xp; }
      const total=Number(extraXp||0)+bonus;
      await db.prepare("UPDATE users SET xp=xp+?,weekly_xp=weekly_xp+?,earned_badges=? WHERE id=?")
        .bind(total,total,JSON.stringify([...owned]),uid).run();
      return newly;
    };
    const requireAdminActor = async () => {
      const actor = await requireSignedIn();
      if (!actor) return { error: json({error:"Authentication required. Please sign in."},401) };
      if (actor.role !== "admin") return { error: json({error:"Administrator privileges required."},403) };
      return { actor };
    };

    // Lesson completion and XP award
    let routeMatch = path.match(/^\/api\/lessons\/([^/]+)\/complete$/);
    if (method === "POST" && routeMatch) {
      const actor=await requireSignedIn();
      if (!actor) return json({error:"Authentication required. Please sign in."},401);
      const lessonId=decodeURIComponent(routeMatch[1]);
      const lesson=await db.prepare("SELECT id,xp_reward,estimated_minutes FROM lessons WHERE id=? AND is_published=1").bind(lessonId).first();
      if (!lesson) return json({error:"Lesson not found."},404);
      const existing=await db.prepare("SELECT lesson_id FROM lesson_completions WHERE user_id=? AND lesson_id=?").bind(actor.id,lessonId).first();
      let xpAwarded=0, newBadges=[];
      if (!existing) {
        const now=new Date().toISOString();
        await db.prepare("INSERT INTO lesson_completions(user_id,lesson_id,completed_at) VALUES(?,?,?)").bind(actor.id,lessonId,now).run();
        await db.prepare("UPDATE users SET learning_minutes=learning_minutes+? WHERE id=?").bind(Number(lesson.estimated_minutes||30),actor.id).run();
        await updateActivityStreak(actor.id);
        xpAwarded=Number(lesson.xp_reward||100);
        newBadges=await awardProgressXp(actor.id,xpAwarded);
      }
      return json({alreadyCompleted:Boolean(existing),xpAwarded,newBadges,user:await profile(db,actor.id)});
    }

    // Progressive puzzle hints
    routeMatch=path.match(/^\/api\/puzzles\/([^/]+)\/hint$/);
    if (method==="POST" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const puzzleId=decodeURIComponent(routeMatch[1]);
      const puzzle=await db.prepare("SELECT id,difficulty,hints_json,xp_reward FROM puzzles WHERE id=? AND is_published=1").bind(puzzleId).first();
      if(!puzzle) return json({error:"Challenge not found."},404);
      const account=await db.prepare("SELECT xp,role FROM users WHERE id=?").bind(actor.id).first();
      if(!isPuzzleUnlocked(Number(account?.xp||0),account?.role,puzzle.difficulty))
        return json({error:"This "+puzzle.difficulty+" challenge unlocks at "+getRequiredXpForPuzzle(puzzle.difficulty)+" XP."},403);
      const hints=safeParse(puzzle.hints_json,[]);
      const old=await db.prepare("SELECT hints_revealed FROM puzzle_hints_used WHERE user_id=? AND puzzle_id=?").bind(actor.id,puzzleId).first();
      const next=Math.min(hints.length,Number(old?.hints_revealed||0)+1);
      await db.prepare("INSERT INTO puzzle_hints_used(user_id,puzzle_id,hints_revealed,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,puzzle_id) DO UPDATE SET hints_revealed=excluded.hints_revealed,updated_at=excluded.updated_at")
        .bind(actor.id,puzzleId,next,new Date().toISOString()).run();
      return json({hintsRevealed:next,hints:hints.slice(0,next),adjustedXpReward:computeAdjustedXp(Number(puzzle.xp_reward||100),next)});
    }

    // Puzzle answer verification
    routeMatch=path.match(/^\/api\/puzzles\/([^/]+)\/verify$/);
    if(method==="POST" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const puzzleId=decodeURIComponent(routeMatch[1]);
      const answer=clean((await request.json()).answer,500);
      if(!answer) return json({error:"Please submit an answer before verifying."},400);
      const body=await request.clone().json().catch(()=>({}));
      const puzzle=await db.prepare("SELECT * FROM puzzles WHERE id=? AND is_published=1").bind(puzzleId).first();
      if(!puzzle) return json({error:"Challenge not found."},404);
      const account=await db.prepare("SELECT xp,role FROM users WHERE id=?").bind(actor.id).first();
      if(!isPuzzleUnlocked(Number(account?.xp||0),account?.role,puzzle.difficulty))
        return json({error:"Locked tier: earn "+getRequiredXpForPuzzle(puzzle.difficulty)+" XP to unlock "+puzzle.difficulty+" challenges."},403);
      const accepted=safeParse(puzzle.accepted_answers_json,[]);
      const correct=accepted.some(x=>String(x).trim().toLowerCase()===answer.trim().toLowerCase());
      const hint=await db.prepare("SELECT hints_revealed FROM puzzle_hints_used WHERE user_id=? AND puzzle_id=?").bind(actor.id,puzzleId).first();
      const hintsUsed=Number(hint?.hints_revealed||0);
      const elapsed=Math.max(0,Math.min(7200,Math.round(Number(body.elapsedSeconds||0))));
      await db.prepare("UPDATE users SET total_attempts=total_attempts+1,correct_attempts=correct_attempts+?,learning_minutes=learning_minutes+5 WHERE id=?").bind(correct?1:0,actor.id).run();
      const now=new Date().toISOString();
      if(!correct) {
        await db.prepare("INSERT INTO puzzle_attempts(id,user_id,puzzle_id,is_correct,hints_used,xp_awarded,elapsed_seconds,created_at) VALUES(?,?,?,0,?,0,?,?)")
          .bind("att_"+crypto.randomUUID().slice(0,12),actor.id,puzzleId,hintsUsed,elapsed,now).run();
        return json({correct:false,feedback:"Not quite right. Review the challenge objective or reveal the next progressive hint.",user:await profile(db,actor.id)});
      }
      const already=await db.prepare("SELECT puzzle_id FROM puzzle_solves WHERE user_id=? AND puzzle_id=?").bind(actor.id,puzzleId).first();
      let xpAwarded=0,newBadges=[];
      if(!already) {
        await db.prepare("INSERT INTO puzzle_solves(user_id,puzzle_id,solved_at) VALUES(?,?,?)").bind(actor.id,puzzleId,now).run();
        await db.prepare("UPDATE puzzles SET solve_count=solve_count+1 WHERE id=?").bind(puzzleId).run();
        await updateActivityStreak(actor.id);
        xpAwarded=computeAdjustedXp(Number(puzzle.xp_reward||100),hintsUsed);
        newBadges=await awardProgressXp(actor.id,xpAwarded);
      }
      await db.prepare("INSERT INTO puzzle_attempts(id,user_id,puzzle_id,is_correct,hints_used,xp_awarded,elapsed_seconds,created_at) VALUES(?,?,?,1,?,?,?,?)")
        .bind("att_"+crypto.randomUUID().slice(0,12),actor.id,puzzleId,hintsUsed,xpAwarded,elapsed,now).run();
      return json({correct:true,alreadySolved:Boolean(already),xpAwarded,hintsUsed,newBadges,solutionExplanation:String(puzzle.solution_explanation||""),stepByStepSolution:safeParse(puzzle.step_by_step_json,[]),relatedLessonId:puzzle.related_lesson_id||undefined,nextPuzzleId:puzzle.next_puzzle_id||undefined,feedback:already?"Verified! You already earned XP for this challenge.": "Challenge verified! +"+xpAwarded+" XP awarded.",user:await profile(db,actor.id)});
    }

    // Reveal a puzzle solution after its XP tier is unlocked
    routeMatch=path.match(/^\/api\/puzzles\/([^/]+)\/reveal-solution$/);
    if(method==="POST" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const puzzle=await db.prepare("SELECT difficulty,solution_explanation,step_by_step_json FROM puzzles WHERE id=?").bind(decodeURIComponent(routeMatch[1])).first();
      if(!puzzle) return json({error:"Challenge not found."},404);
      const account=await db.prepare("SELECT xp,role FROM users WHERE id=?").bind(actor.id).first();
      if(!isPuzzleUnlocked(Number(account?.xp||0),account?.role,puzzle.difficulty)) return json({error:"Unlock this difficulty tier first before viewing its walkthrough."},403);
      return json({solutionExplanation:puzzle.solution_explanation,stepByStepSolution:safeParse(puzzle.step_by_step_json,[])});
    }

    // Practical lab status and verification
    if(method==="GET" && path==="/api/labs/status") {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const rows=await db.prepare("SELECT lab_id,xp_awarded,completed_at FROM lab_completions WHERE user_id=?").bind(actor.id).all();
      return json({completions:rows.results||[]});
    }
    routeMatch=path.match(/^\/api\/labs\/([^/]+)\/verify$/);
    if(method==="POST" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const labId=decodeURIComponent(routeMatch[1]);
      const specs={
        "lab-linux-terminal":{answers:["CYBERQUEST{env_secret_audit_402}","env_secret_audit_402"],xp:120,explanation:"You located the misconfigured .env.bak service credential artifact in the lab environment."},
        "lab-packet-inspector":{answers:["203.0.113.99","198.51.100.42:8443"],xp:130,explanation:"The packet evidence exposed the suspicious outbound destination."},
        "lab-web-sqli":{answers:["' OR 1=1 --","' or 1=1 --","' OR '1'='1' --"],xp:140,explanation:"You identified the unsafe query predicate and its security impact."},
        "lab-forensics-ioc":{answers:["4d5a9000","mz","185.220.101.45"],xp:150,explanation:"You identified the executable magic header and suspicious outbound indicator."}
      };
      const spec=specs[labId];
      if(!spec) return json({error:"Lab module not found."},404);
      const body=await request.json();
      const answer=clean(body.answer,200).toLowerCase();
      if(!answer) return json({error:"Enter the lab finding or flag to verify."},400);
      if(!spec.answers.some(x=>x.toLowerCase()===answer)) return json({correct:false,feedback:"Finding does not match the expected lab evidence. Inspect the lab artifacts again."});
      const exists=await db.prepare("SELECT lab_id FROM lab_completions WHERE user_id=? AND lab_id=?").bind(actor.id,labId).first();
      let xpAwarded=0,newBadges=[];
      if(!exists) {
        await db.prepare("INSERT INTO lab_completions(user_id,lab_id,xp_awarded,completed_at) VALUES(?,?,?,?)").bind(actor.id,labId,spec.xp,new Date().toISOString()).run();
        await db.prepare("UPDATE users SET learning_minutes=learning_minutes+15 WHERE id=?").bind(actor.id).run();
        await updateActivityStreak(actor.id);
        xpAwarded=spec.xp;
        newBadges=await awardProgressXp(actor.id,xpAwarded);
      }
      return json({correct:true,alreadyCompleted:Boolean(exists),xpAwarded,newBadges,explanation:spec.explanation,user:await profile(db,actor.id)});
    }

    // Exam submission and score persistence
    routeMatch=path.match(/^\/api\/exams\/([^/]+)\/submit$/);
    if(method==="POST" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const examId=decodeURIComponent(routeMatch[1]);
      const exam=await db.prepare("SELECT * FROM exams WHERE id=? AND is_published=1").bind(examId).first();
      if(!exam) return json({error:"Examination not found."},404);
      const body=await request.json();
      const answers=body.answers && typeof body.answers==="object" ? body.answers : {};
      const questions=safeParse(exam.questions_json,[]);
      let correctCount=0;
      const feedback=questions.map(q=>{
        const selectedIndex=typeof answers[q.id]==="number"?answers[q.id]:-1;
        const isCorrect=selectedIndex===Number(q.correctIndex);
        if(isCorrect) correctCount++;
        return {questionId:q.id,prompt:q.prompt,selectedIndex,correctIndex:q.correctIndex,isCorrect,explanation:q.explanation};
      });
      const total=questions.length||1;
      const score=Math.round(correctCount/total*100);
      const passed=score>=Number(exam.passing_score_percent);
      const prior=await db.prepare("SELECT id FROM exam_results WHERE user_id=? AND exam_id=? AND passed=1").bind(actor.id,examId).first();
      const xpAwarded=passed&&!prior?Number(exam.xp_reward||200):0;
      const id="res_"+crypto.randomUUID().slice(0,12), now=new Date().toISOString();
      const duration=Math.max(1,Math.min(7200,Number(body.durationSeconds||60)));
      await db.prepare("INSERT INTO exam_results(id,exam_id,exam_title,user_id,score_percent,correct_count,total_questions,passed,xp_awarded,duration_seconds,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,examId,String(exam.title),actor.id,score,correctCount,total,passed?1:0,xpAwarded,duration,now).run();
      await db.prepare("UPDATE users SET total_attempts=total_attempts+?,correct_attempts=correct_attempts+?,learning_minutes=learning_minutes+? WHERE id=?")
        .bind(total,correctCount,Math.max(1,Math.round(duration/60)),actor.id).run();
      await updateActivityStreak(actor.id);
      const newBadges=await awardProgressXp(actor.id,xpAwarded);
      const result={id,examId,examTitle:String(exam.title),userId:actor.id,scorePercent:score,correctCount,totalQuestions:total,passed,xpAwarded,durationSeconds:duration,createdAt:now,feedback};
      return json({result,newBadges,user:await profile(db,actor.id)});
    }

    // Private study notes
    if(method==="GET" && path==="/api/notes") {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const rows=await db.prepare("SELECT * FROM notes WHERE user_id=? ORDER BY updated_at DESC LIMIT 100").bind(actor.id).all();
      return json({notes:(rows.results||[]).map(n=>({id:String(n.id),userId:String(n.user_id),topicId:n.topic_id?String(n.topic_id):undefined,title:String(n.title),content:String(n.content),updatedAt:String(n.updated_at)}))});
    }
    if(method==="POST" && path==="/api/notes") {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const body=await request.json();
      const title=clean(body.title,140), content=clean(body.content,8000);
      const topicId=body.topicId && /^[A-Za-z0-9_-]+$/.test(String(body.topicId))?String(body.topicId):null;
      if(!title||!content) return json({error:"Note title and content are required."},400);
      const id="note_"+crypto.randomUUID().slice(0,12),now=new Date().toISOString();
      await db.prepare("INSERT INTO notes(id,user_id,topic_id,title,content,updated_at) VALUES(?,?,?,?,?,?)").bind(id,actor.id,topicId,title,content,now).run();
      return json({note:{id,userId:actor.id,topicId:topicId||undefined,title,content,updatedAt:now}},201);
    }
    routeMatch=path.match(/^\/api\/notes\/([^/]+)$/);
    if(method==="DELETE" && routeMatch) {
      const actor=await requireSignedIn();
      if(!actor) return json({error:"Authentication required. Please sign in."},401);
      const result=await db.prepare("DELETE FROM notes WHERE id=? AND user_id=?").bind(decodeURIComponent(routeMatch[1]),actor.id).run();
      if(!result.meta?.changes) return json({error:"Note not found."},404);
      return json({deleted:true});
    }

    // Public student leaderboard
    if(method==="GET" && path==="/api/leaderboard") {
      const rows=await db.prepare("SELECT u.id,u.name,u.handle,u.xp,u.weekly_xp,u.streak,u.total_attempts,u.correct_attempts,(SELECT COUNT(*) FROM puzzle_solves ps WHERE ps.user_id=u.id) AS solved_count FROM users u WHERE u.role='student' ORDER BY u.xp DESC LIMIT 50").all();
      const entries=(rows.results||[]).map(r=>{
        const xp=Number(r.xp||0),level=Math.max(1,Math.floor(Math.sqrt(xp/100))+1);
        let rankTitle="Zero-Day Initiate";
        if(level>=15) rankTitle="Principal Security Architect"; else if(level>=11) rankTitle="Master Cyber Operator"; else if(level>=8) rankTitle="Senior Threat Researcher"; else if(level>=5) rankTitle="Penetration Specialist"; else if(level>=3) rankTitle="Security Analyst"; else if(level>=2) rankTitle="Network Apprentice";
        const attempts=Number(r.total_attempts||0);
        return {id:String(r.id),name:String(r.name),handle:String(r.handle||""),xp,weeklyXp:Number(r.weekly_xp||0),level,rankTitle,streak:Number(r.streak||1),solvedCount:Number(r.solved_count||0),accuracyRate:attempts?Math.round(Number(r.correct_attempts||0)/attempts*100):100};
      });
      return json({entries});
    }

    // Admin stage editor
    routeMatch=path.match(/^\/api\/admin\/stages\/([^/]+)$/);
    if(method==="PUT" && routeMatch) {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const body=await request.json(),id=decodeURIComponent(routeMatch[1]);
      const title=clean(body.title,120),subtitle=clean(body.subtitle,160),description=clean(body.description,1000);
      if(!title||!subtitle||!description) return json({error:"Stage title, subtitle and description are required."},400);
      await db.prepare("UPDATE stages SET title=?,subtitle=?,description=?,required_xp_to_unlock=?,is_published=? WHERE id=?")
        .bind(title,subtitle,description,Math.max(0,Number(body.requiredXpToUnlock||0)),body.isPublished===false?0:1,id).run();
      return json({updated:true});
    }

    // Admin lesson creation/deletion
    if(method==="POST" && path==="/api/admin/lessons") {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const body=await request.json(),stageOrder=Math.max(1,Math.min(10,Number(body.stageOrder||1)));
      const title=clean(body.title,180),summary=clean(body.summary,500),difficulty=clean(body.difficulty,30)||"Beginner";
      if(!title||!summary) return json({error:"Lesson title and summary are required."},400);
      const id="les_"+crypto.randomUUID().slice(0,10),slug=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,40)+"-"+id.slice(-4),now=new Date().toISOString();
      const xp=Math.max(20,Math.min(1000,Number(body.xpReward||120))),minutes=Math.max(10,Math.min(180,Number(body.estimatedMinutes||35)));
      const introduction=clean(body.introduction,4000)||summary,technical=clean(body.technicalExplanation,6000)||summary;
      const lesson={id,stageId:"stage-"+stageOrder,stageOrder,slug,title,summary,estimatedMinutes:minutes,xpReward:xp,difficulty,introduction,terminology:Array.isArray(body.terminology)?body.terminology:[{term:title,definition:summary}],importance:clean(body.importance,2000)||"Essential competency for cybersecurity engineering.",howItWorksInternally:clean(body.howItWorksInternally,4000)||technical,technicalExplanation:technical,realWorldExamples:Array.isArray(body.realWorldExamples)?body.realWorldExamples:[{title:"Security case",scenario:summary,impact:"Demonstrates the importance of defense in depth."}],diagramSpec:{type:"flow",caption:title+" Architecture Flow",nodes:[{label:"Input & telemetry",detail:"Ingress boundary"},{label:"Core mechanism",detail:summary},{label:"Security control",detail:"Validation and monitoring"}]},practicalDemonstrations:[{title:"Hands-on verification",codeOrOutput:clean(body.demoCode,2000)||"echo Verify security controls",walkthrough:"Review the output carefully."}],commandsAndTools:Array.isArray(body.commandsAndTools)?body.commandsAndTools:[],exercises:[],commonMistakes:[],interviewQuestions:[{question:"Explain "+title,answer:technical,difficulty}],isPublished:true};
      await db.prepare("INSERT INTO lessons(id,stage_id,stage_order,slug,title,summary,estimated_minutes,xp_reward,difficulty,content_json,is_published,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)")
        .bind(id,lesson.stageId,stageOrder,slug,title,summary,minutes,xp,difficulty,JSON.stringify(lesson),now).run();
      return json({lesson},201);
    }
    routeMatch=path.match(/^\/api\/admin\/lessons\/([^/]+)$/);
    if(method==="DELETE" && routeMatch) {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      await db.prepare("DELETE FROM lessons WHERE id=?").bind(decodeURIComponent(routeMatch[1])).run();
      return json({deleted:true});
    }

    // Admin puzzle export and import
    if(method==="GET" && path==="/api/admin/puzzles/export") {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const rows=await db.prepare("SELECT * FROM puzzles ORDER BY stage_order,code").all();
      const puzzles=(rows.results||[]).map(p=>({id:p.id,code:p.code,topic:p.topic,subtopic:p.subtopic,stageOrder:Number(p.stage_order),difficulty:p.difficulty,category:p.category,challengeType:p.challenge_type,title:p.title,description:p.description,learningObjective:p.learning_objective,estimatedMinutes:Number(p.estimated_minutes||10),artifact:p.artifact||undefined,options:safeParse(p.options_json,null),inputPlaceholder:p.input_placeholder||undefined,hints:safeParse(p.hints_json,[]),acceptedAnswers:safeParse(p.accepted_answers_json,[]),solutionExplanation:p.solution_explanation,stepByStepSolution:safeParse(p.step_by_step_json,[]),xpReward:Number(p.xp_reward),isCtf:Boolean(p.is_ctf),isDaily:Boolean(p.is_daily),isWeekly:Boolean(p.is_weekly),isTimed:Boolean(p.is_timed),relatedLessonId:p.related_lesson_id||undefined,nextPuzzleId:p.next_puzzle_id||undefined,isPublished:Boolean(p.is_published)}));
      return json({exportedAt:new Date().toISOString(),count:puzzles.length,puzzles});
    }
    if(method==="POST" && path==="/api/admin/puzzles/import") {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const body=await request.json(),items=Array.isArray(body.puzzles)?body.puzzles:Array.isArray(body)?body:null;
      if(!items||items.length<1||items.length>200) return json({error:"Provide a JSON array of 1 to 200 puzzle objects."},400);
      let imported=0,updated=0,skipped=0;
      for(const p of items) {
        if(!p||typeof p!=="object"||!clean(p.title,160)||!clean(p.description,2500)||!Array.isArray(p.acceptedAnswers)||!p.acceptedAnswers.length||!Array.isArray(p.hints)||p.hints.length<3){skipped++;continue;}
        const id=p.id&&/^[A-Za-z0-9_-]+$/.test(String(p.id))?String(p.id):"puz_"+crypto.randomUUID().slice(0,10);
        const exists=await db.prepare("SELECT id FROM puzzles WHERE id=?").bind(id).first();
        const stage=Math.max(1,Math.min(10,Number(p.stageOrder||1))),category=clean(p.category,60)||"Computer Fundamentals",difficulty=clean(p.difficulty,30)||"Intermediate";
        const vals=[clean(p.code,32)||("CQ-IMP-"+id.slice(-6)),clean(p.topic,80)||category,clean(p.subtopic,80)||"Imported",stage,difficulty,category,clean(p.challengeType,60)||"Multiple choice",clean(p.title,160),clean(p.description,2500),clean(p.learningObjective,400)||"Analyze a security scenario.",Math.max(2,Math.min(120,Number(p.estimatedMinutes||10))),p.artifact?clean(p.artifact,4000):null,p.options?JSON.stringify(p.options):null,clean(p.inputPlaceholder,120)||"Enter your answer",JSON.stringify(p.hints.slice(0,3)),JSON.stringify(p.acceptedAnswers),clean(p.solutionExplanation,2500)||"Review the accepted answer.",JSON.stringify(p.stepByStepSolution||[]),Math.max(25,Math.min(1000,Number(p.xpReward||100))),p.isCtf?1:0,p.isDaily?1:0,p.isWeekly?1:0,p.isTimed?1:0,p.relatedLessonId||"les-1-arch",p.nextPuzzleId||null,p.isPublished===false?0:1,new Date().toISOString()];
        if(exists) {
          await db.prepare("UPDATE puzzles SET code=?,topic=?,subtopic=?,stage_order=?,difficulty=?,category=?,challenge_type=?,title=?,description=?,learning_objective=?,estimated_minutes=?,artifact=?,options_json=?,input_placeholder=?,hints_json=?,accepted_answers_json=?,solution_explanation=?,step_by_step_json=?,xp_reward=?,is_ctf=?,is_daily=?,is_weekly=?,is_timed=?,related_lesson_id=?,next_puzzle_id=?,is_published=?,updated_at=? WHERE id=?")
            .bind(...vals,id).run(); updated++;
        } else {
          await db.prepare("INSERT INTO puzzles(id,code,topic,subtopic,stage_order,difficulty,category,challenge_type,title,description,learning_objective,estimated_minutes,artifact,options_json,input_placeholder,hints_json,accepted_answers_json,solution_explanation,step_by_step_json,xp_reward,is_ctf,is_daily,is_weekly,is_timed,related_lesson_id,next_puzzle_id,is_published,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
            .bind(id,...vals).run(); imported++;
        }
      }
      return json({imported,updated,skipped});
    }
    routeMatch=path.match(/^\/api\/admin\/puzzles\/([^/]+)$/);
    if((method==="PUT"||method==="DELETE") && routeMatch) {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const id=decodeURIComponent(routeMatch[1]);
      if(method==="DELETE"){await db.prepare("DELETE FROM puzzles WHERE id=?").bind(id).run();return json({deleted:true});}
      const body=await request.json(),old=await db.prepare("SELECT * FROM puzzles WHERE id=?").bind(id).first();
      if(!old)return json({error:"Puzzle not found."},404);
      const hints=Array.isArray(body.hints)&&body.hints.length>=3?JSON.stringify(body.hints.slice(0,3)):old.hints_json;
      const accepted=Array.isArray(body.acceptedAnswers)&&body.acceptedAnswers.length?JSON.stringify(body.acceptedAnswers):old.accepted_answers_json;
      await db.prepare("UPDATE puzzles SET title=?,description=?,learning_objective=?,category=?,topic=?,difficulty=?,challenge_type=?,stage_order=?,estimated_minutes=?,xp_reward=?,artifact=?,hints_json=?,accepted_answers_json=?,solution_explanation=?,step_by_step_json=?,related_lesson_id=?,next_puzzle_id=?,is_ctf=?,is_daily=?,is_weekly=?,is_timed=?,is_published=?,updated_at=? WHERE id=?")
        .bind(clean(body.title,160)||old.title,clean(body.description,2500)||old.description,clean(body.learningObjective,400)||old.learning_objective,clean(body.category,60)||old.category,clean(body.category,60)||old.topic,clean(body.difficulty,30)||old.difficulty,clean(body.challengeType,60)||old.challenge_type,Math.max(1,Math.min(10,Number(body.stageOrder??old.stage_order))),Math.max(2,Math.min(120,Number(body.estimatedMinutes??old.estimated_minutes))),Math.max(25,Math.min(1000,Number(body.xpReward??old.xp_reward))),body.artifact!==undefined?clean(body.artifact,4000):old.artifact,hints,accepted,clean(body.solutionExplanation,2500)||old.solution_explanation,Array.isArray(body.stepByStepSolution)?JSON.stringify(body.stepByStepSolution):old.step_by_step_json,body.relatedLessonId??old.related_lesson_id,body.nextPuzzleId??old.next_puzzle_id,body.isCtf===undefined?old.is_ctf:(body.isCtf?1:0),body.isDaily===undefined?old.is_daily:(body.isDaily?1:0),body.isWeekly===undefined?old.is_weekly:(body.isWeekly?1:0),body.isTimed===undefined?old.is_timed:(body.isTimed?1:0),body.isPublished===undefined?old.is_published:(body.isPublished?1:0),new Date().toISOString(),id).run();
      return json({updated:true,id});
    }
    if(method==="POST" && path==="/api/admin/puzzles") {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const body=await request.json(),title=clean(body.title,160),description=clean(body.description,2500);
      const accepted=Array.isArray(body.acceptedAnswers)?body.acceptedAnswers.map(x=>clean(x,300)).filter(Boolean):[];
      if(!title||!description||!accepted.length)return json({error:"Puzzle title, description and accepted answer are required."},400);
      const id="puz_"+crypto.randomUUID().slice(0,10),code="CQ-"+id.slice(-6).toUpperCase(),category=clean(body.category,60)||"Computer Fundamentals",now=new Date().toISOString();
      await db.prepare("INSERT INTO puzzles(id,code,topic,subtopic,stage_order,difficulty,category,challenge_type,title,description,learning_objective,estimated_minutes,artifact,terminal_sim_json,options_json,input_placeholder,hints_json,accepted_answers_json,solution_explanation,step_by_step_json,xp_reward,is_ctf,is_daily,is_weekly,is_timed,related_ids_json,related_lesson_id,next_puzzle_id,solve_count,is_published,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?,?,?,?,?,?,?,?,?,?,?,'[]',?,?,0,?,?)")
        .bind(id,code,category,clean(body.subtopic,80)||"Custom Lab",Math.max(1,Math.min(10,Number(body.stageOrder||1))),clean(body.difficulty,30)||"Intermediate",category,clean(body.challengeType,60)||"Multiple choice",title,description,clean(body.learningObjective,400)||"Apply cybersecurity analysis.",Math.max(2,Math.min(120,Number(body.estimatedMinutes||10))),clean(body.artifact,4000)||null,body.options?JSON.stringify(body.options):null,clean(body.inputPlaceholder,120)||"Enter your answer",JSON.stringify(Array.isArray(body.hints)?body.hints.slice(0,3):["Review the evidence.","Check the expected behavior.","Validate your conclusion."]),JSON.stringify(accepted),clean(body.solutionExplanation,2500)||"Verified solution.",JSON.stringify(body.stepByStepSolution||[]),Math.max(25,Math.min(1000,Number(body.xpReward||100))),body.isCtf?1:0,body.isDaily?1:0,body.isWeekly?1:0,body.isTimed?1:0,body.relatedLessonId||"les-1-arch",body.nextPuzzleId||null,body.isPublished===false?0:1,now).run();
      return json({id,code},201);
    }

    // Admin exam question and announcements
    routeMatch=path.match(/^\/api\/admin\/exams\/([^/]+)\/questions$/);
    if(method==="POST" && routeMatch) {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const id=decodeURIComponent(routeMatch[1]),exam=await db.prepare("SELECT questions_json FROM exams WHERE id=?").bind(id).first();
      if(!exam)return json({error:"Exam not found."},404);
      const body=await request.json(),prompt=clean(body.prompt,600),options=Array.isArray(body.options)?body.options.map(x=>clean(x,250)).filter(Boolean):[],correct=Number(body.correctIndex||0);
      if(!prompt||options.length<2||correct<0||correct>=options.length)return json({error:"Valid question prompt, at least 2 options and a valid correct index are required."},400);
      const questions=safeParse(exam.questions_json,[]),question={id:"q_"+crypto.randomUUID().slice(0,8),prompt,options,correctIndex:correct,difficulty:clean(body.difficulty,30)||"Intermediate",topicTag:clean(body.topicTag,80)||"Cybersecurity",explanation:clean(body.explanation,1000)||"Review the corresponding lesson."};
      questions.push(question);
      await db.prepare("UPDATE exams SET questions_json=? WHERE id=?").bind(JSON.stringify(questions),id).run();
      return json({question},201);
    }
    if(method==="POST" && path==="/api/admin/announcements") {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      const body=await request.json(),title=clean(body.title,140),message=clean(body.body,1000),category=["Curriculum","Competition","Platform"].includes(body.category)?body.category:"Platform";
      if(!title||!message)return json({error:"Announcement title and body are required."},400);
      const id="ann_"+crypto.randomUUID().slice(0,10),now=new Date().toISOString();
      await db.prepare("INSERT INTO announcements(id,title,body,category,created_at,is_active) VALUES(?,?,?,?,?,1)").bind(id,title,message,category,now).run();
      return json({id,title,body:message,category,createdAt:now,isActive:true},201);
    }
    routeMatch=path.match(/^\/api\/admin\/announcements\/([^/]+)$/);
    if(method==="DELETE" && routeMatch) {
      const auth=await requireAdminActor(); if(auth.error) return auth.error;
      await db.prepare("DELETE FROM announcements WHERE id=?").bind(decodeURIComponent(routeMatch[1])).run();
      return json({deleted:true});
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
