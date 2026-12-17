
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

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function dbFirst(db, sql, ...values) {
  return db.prepare(sql).bind(...values).first();
}

async function dbAll(db, sql, ...values) {
  const result = await db.prepare(sql).bind(...values).all();
  return result.results || [];
}

async function dbRun(db, sql, ...values) {
  return db.prepare(sql).bind(...values).run();
}

function cleanString(value, maxLength = 160) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function signToken(userId, role, secret) {
  const payload = base64Url(
    new TextEncoder().encode(
      JSON.stringify({
        uid: userId,
        role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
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

  return `${payload}.${base64Url(new Uint8Array(signature))}`;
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

    const bytes = Uint8Array.from(
      atob(signature.replace(/-/g, "+").replace(/_/g, "/")),
      c => c.charCodeAt(0)
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      bytes,
      new TextEncoder().encode(payload)
    );

    if (!valid) return null;

    const decoded = atob(
      payload.replace(/-/g, "+").replace(/_/g, "/")
    );

    const data = JSON.parse(decoded);

    if (!data.uid || !data.exp || data.exp < Date.now()) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  try {
    if (!env.cyberquest) {
      return json({ error: "CyberQuest D1 database binding is missing." }, 500);
    }

    if (!env.SESSION_SECRET) {
      return json({ error: "SESSION_SECRET is not configured." }, 500);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    const db = env.cyberquest;

    if (method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": url.origin,
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    if (method === "GET" && path === "/api/backend-status") {
      const result = await dbFirst(
        db,
        "SELECT COUNT(*) AS total FROM users"
      );

      return json({
        ok: true,
        message: "CyberQuest Cloudflare backend connected.",
        database: "cyberquest",
        users: Number(result?.total || 0),
      });
    }

    return json({
      error: "This API route has not been migrated yet.",
      path,
      method,
    }, 501);

  } catch (error) {
    console.error("CyberQuest API error:", error);
    return json({ error: "Internal server error." }, 500);
  }
}

