
const encoder = new TextEncoder();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/")
    + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function safeEqual(a, b) {
  const x = encoder.encode(String(a));
  const y = encoder.encode(String(b));
  if (x.length !== y.length) return false;
  let result = 0;
  for (let i = 0; i < x.length; i++) result |= x[i] ^ y[i];
  return result === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" },
    key, 256
  );
  return `pbkdf2$310000$${base64url(salt)}$${base64url(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  try {
    const [kind, rounds, saltText, hashText] = stored.split("$");
    if (kind !== "pbkdf2") return false;
    const iterations = Number(rounds);
    if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) {
      return false;
    }
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: fromBase64url(saltText),
        iterations,
        hash: "SHA-256",
      },
      key, 256
    );
    return safeEqual(base64url(new Uint8Array(bits)), hashText);
  } catch {
    return false;
  }
}

async function signToken(userId, role, secret) {
  const payload = base64url(encoder.encode(JSON.stringify({
    uid: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  })));

  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC", key, encoder.encode(payload)
  );
  return `${payload}.${base64url(new Uint8Array(signature))}`;
}

async function verifyToken(token, secret) {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );

    const valid = await crypto.subtle.verify(
      "HMAC", key, fromBase64url(signature), encoder.encode(payload)
    );
    if (!valid) return null;

    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload)));
    if (!data.uid || !data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function clean(value, max = 160) {
  return typeof value === "string"
    ? value.trim().replace(/[<>]/g, "").slice(0, max)
    : "";
}

async function getUser(db, id) {
  return db.prepare(
    "SELECT id,email,name,handle,role,xp,weekly_xp,streak,last_active_date," +
    "learning_minutes,total_attempts,correct_attempts,earned_badges,created_at " +
    "FROM users WHERE id = ?"
  ).bind(id).first();
}

async function buildProfile(db, user) {
  if (!user) return null;

  const completed = await db.prepare(
    "SELECT lesson_id FROM lesson_completions WHERE user_id = ?"
  ).bind(user.id).all();

  const solved = await db.prepare(
    "SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?"
  ).bind(user.id).all();

  const xp = Number(user.xp || 0);
  const level = Math.max(1, Math.floor(xp / 500) + 1);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    handle: user.handle,
    role: user.role,
    xp,
    level,
    rankTitle: level >= 20 ? "Cyber Legend" :
      level >= 10 ? "Elite Operator" :
      level >= 5 ? "Security Specialist" : "Cyber Rookie",
    streak: Number(user.streak || 1),
    learningMinutes: Number(user.learning_minutes || 0),
    accuracyRate: Number(user.total_attempts || 0) > 0
      ? Math.round(Number(user.correct_attempts || 0) /
          Number(user.total_attempts) * 100)
      : 100,
    totalAttempts: Number(user.total_attempts || 0),
    correctAttempts: Number(user.correct_attempts || 0),
    completedLessonIds: (completed.results || []).map(r => String(r.lesson_id)),
    solvedPuzzleIds: (solved.results || []).map(r => String(r.puzzle_id)),
    earnedBadges: JSON.parse(user.earned_badges || "[]"),
    unlockedStageOrder: user.role === "admin" ? 10 : 1,
    createdAt: user.created_at,
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.cyberquest;

  if (!db) return json({ error: "CyberQuest D1 database binding is missing." }, 500);

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method.toUpperCase();

  if (path === "/api/health" && method === "GET") {
    const result = await db.prepare(
      "SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE '_cf_%'"
    ).first();
    return json({ ok: true, database: "cyberquest", applicationTables: result.count });
  }

  if (!env.SESSION_SECRET) {
    return json({ error: "Server configuration missing: SESSION_SECRET." }, 500);
  }

  let body = {};
  if (method !== "GET" && method !== "HEAD") {
    try {
      const raw = await request.text();
      if (raw.length > 1024 * 1024) return json({ error: "Request too large." }, 413);
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return json({ error: "Invalid JSON request." }, 400);
    }
  }

  try {
    if (path === "/api/auth/bootstrap-status" && method === "GET") {
      const admin = await db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role='admin'"
      ).first();

      return json({
        adminExists: Number(admin.count) > 0,
        envPasscodeConfigured: Boolean(env.ADMIN_PASSCODE),
      });
    }

    if (path === "/api/auth/register" && method === "POST") {
      const email = clean(body.email, 160).toLowerCase();
      const name = clean(body.name, 80);
      const password = typeof body.password === "string" ? body.password : "";
      const handleInput = clean(body.handle, 40).replace(/[^a-zA-Z0-9_-]/g, "");

      if (!email.includes("@") || !name || password.length < 8) {
        return json({ error: "Valid email, name, and password (8+ characters) are required." }, 400);
      }

      const existing = await db.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) return json({ error: "An account with this email already exists." }, 409);

      const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
      const handle = handleInput ||
        `${name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "operator"}_${id.slice(-4)}`;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      await db.prepare(`
        INSERT INTO users
        (id,email,name,handle,password_hash,role,xp,weekly_xp,streak,last_active_date,created_at)
        VALUES (?,?,?,?,?,'student',0,0,1,?,?)
      `).bind(id, email, name, handle, passwordHash, now.slice(0, 10), now).run();

      const user = await getUser(db, id);
      return json({
        token: await signToken(id, "student", env.SESSION_SECRET),
        user: await buildProfile(db, user),
      }, 201);
    }

    if (path === "/api/auth/claim-admin" && method === "POST") {
      if (!env.ADMIN_PASSCODE) {
        return json({ error: "Admin setup is disabled until ADMIN_PASSCODE is configured in Cloudflare." }, 503);
      }

      const admins = await db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role='admin'"
      ).first();

      if (Number(admins.count) > 0) {
        return json({ error: "Administrator account has already been claimed." }, 403);
      }

      if (!safeEqual(String(body.passcode || ""), env.ADMIN_PASSCODE)) {
        return json({ error: "Invalid server administrator passcode." }, 403);
      }

      const email = clean(body.email, 160).toLowerCase();
      const name = clean(body.name, 80) || "Platform Administrator";
      const password = typeof body.password === "string" ? body.password : "";

      if (!email.includes("@") || password.length < 8) {
        return json({ error: "Valid admin email and password (8+ characters) are required." }, 400);
      }

      const existing = await db.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) return json({ error: "This email is already registered. Use a distinct admin email." }, 409);

      const id = `adm_${crypto.randomUUID().slice(0, 12)}`;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      await db.prepare(`
        INSERT INTO users
        (id,email,name,handle,password_hash,role,xp,weekly_xp,streak,last_active_date,created_at)
        VALUES (?,?,?,'cq_admin',?,'admin',3000,0,1,?,?)
      `).bind(id, email, name, passwordHash, now.slice(0, 10), now).run();

      const user = await getUser(db, id);
      return json({
        token: await signToken(id, "admin", env.SESSION_SECRET),
        user: await buildProfile(db, user),
      }, 201);
    }

    if (path === "/api/auth/login" && method === "POST") {
      const email = clean(body.email, 160).toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";

      if (!email || !password) {
        return json({ error: "Email and password are required." }, 400);
      }

      const row = await db.prepare(
        "SELECT id,password_hash,role FROM users WHERE email = ?"
      ).bind(email).first();

      if (!row || !(await verifyPassword(password, row.password_hash))) {
        return json({ error: "Invalid email or password." }, 401);
      }

      const now = new Date().toISOString();
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const today = now.slice(0, 10);
      const streak = row.last_active_date === today
        ? undefined
        : row.last_active_date === yesterday
          ? undefined
          : 1;

      if (row.last_active_date !== today) {
        const current = await db.prepare(
          "SELECT streak,last_active_date FROM users WHERE id=?"
        ).bind(row.id).first();
        const nextStreak = current.last_active_date === yesterday
          ? Number(current.streak || 1) + 1 : streak;
        await db.prepare(
          "UPDATE users SET streak=?,last_active_date=? WHERE id=?"
        ).bind(nextStreak, today, row.id).run();
      }

      const user = await getUser(db, row.id);
      return json({
        token: await signToken(row.id, row.role, env.SESSION_SECRET),
        user: await buildProfile(db, user),
      });
    }

    if (path === "/api/auth/me" && method === "GET") {
      const header = request.headers.get("Authorization") || "";
      if (!header.startsWith("Bearer ")) {
        return json({ error: "Authentication required. Please sign in." }, 401);
      }

      const token = await verifyToken(header.slice(7).trim(), env.SESSION_SECRET);
      if (!token) return json({ error: "Session expired or invalid. Please sign in again." }, 401);

      const user = await getUser(db, token.uid);
      if (!user) return json({ error: "Account not found." }, 401);

      return json({ user: await buildProfile(db, user) });
    }

    return json({
      error: `API route not implemented in this deployment yet: ${method} ${path}`,
    }, 501);
  } catch (error) {
    console.error("CyberQuest API error:", error);
    return json({ error: "A server error occurred. Check the Cloudflare Pages function logs." }, 500);
  }
}
