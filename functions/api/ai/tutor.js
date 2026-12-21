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

const clean = (value, max = 160) =>
  typeof value === "string"
    ? value.replace(/[\\u0000-\\u001f\\u007f]/g, " ").trim().slice(0, max)
    : "";

const decode = (value) =>
  Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4)),
    (char) => char.charCodeAt(0),
  );

async function verifyToken(token, secret) {
  try {
    if (!secret || !token) return null;
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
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

    const data = JSON.parse(new TextDecoder().decode(decode(payload)));
    if (!data.uid || !["student", "admin"].includes(data.role)) return null;
    if (typeof data.exp !== "number" || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

const CATEGORIES = [
  "Computer Fundamentals",
  "Networking",
  "Linux and Windows",
  "Python and Scripting",
  "Web Application Security",
  "Ethical Hacking",
  "Cryptography",
  "Digital Forensics",
  "Malware Analysis",
  "Advanced Cybersecurity and CTF",
];

function canonicalCategory(value) {
  const aliases = {
    Linux: "Linux and Windows",
    Programming: "Python and Scripting",
    "Web security": "Web Application Security",
    "Ethical hacking": "Ethical Hacking",
    "Digital forensics": "Digital Forensics",
    "Malware analysis": "Malware Analysis",
    "Reverse engineering": "Malware Analysis",
    "Cloud security": "Advanced Cybersecurity and CTF",
    "CTF challenges": "Advanced Cybersecurity and CTF",
  };
  return aliases[value] || value;
}

async function getLearnerContext(db, userId) {
  const user = await db.prepare(
    "SELECT xp, total_attempts, correct_attempts FROM users WHERE id = ?",
  ).bind(userId).first();

  if (!user) return { context: "", performanceSummary: null };

  const xp = Number(user.xp || 0);
  const totalAttempts = Number(user.total_attempts || 0);
  const correctAttempts = Number(user.correct_attempts || 0);
  const accuracyRate = totalAttempts
    ? Math.round((correctAttempts / totalAttempts) * 100)
    : 100;
  const recommendedDifficulty =
    xp >= 2200 ? "Master" : xp >= 1000 ? "Advanced" : xp >= 300 ? "Intermediate" : "Beginner";

  const [solves, wrong, allPuzzles] = await Promise.all([
    db.prepare("SELECT puzzle_id FROM puzzle_solves WHERE user_id = ?").bind(userId).all(),
    db.prepare(`
      SELECT p.id, p.category, COUNT(*) AS fails
      FROM puzzle_attempts a
      JOIN puzzles p ON p.id = a.puzzle_id
      WHERE a.user_id = ? AND a.is_correct = 0
      GROUP BY p.category
      ORDER BY fails DESC
      LIMIT 3
    `).bind(userId).all(),
    db.prepare("SELECT id, category FROM puzzles WHERE is_published = 1").all(),
  ]);

  const solved = new Set((solves.results || []).map((row) => String(row.puzzle_id)));
  const weak = new Set((wrong.results || []).map((row) => canonicalCategory(String(row.category || ""))));

  if (weak.size < 2) {
    const completion = CATEGORIES.map((category) => {
      const items = (allPuzzles.results || []).filter(
        (row) => canonicalCategory(String(row.category || "")) === category,
      );
      const completed = items.filter((row) => solved.has(String(row.id))).length;
      return { category, ratio: items.length ? completed / items.length : 1 };
    }).sort((a, b) => a.ratio - b.ratio);

    for (const item of completion.slice(0, 2)) weak.add(item.category);
  }

  const weakCategories = Array.from(weak).slice(0, 3);
  return {
    context: `Learner telemetry: XP=${xp}, accuracy=${accuracyRate}%, recommended tier=${recommendedDifficulty}, solved puzzles=${solved.size}, priority topics=${weakCategories.join(", ")}.`,
    performanceSummary: { xp, accuracyRate, recommendedDifficulty, weakCategories },
  };
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.cyberquest) {
      return json({ error: "CyberQuest database binding is unavailable." }, 500);
    }
    if (!env.GEMINI_API_KEY) {
      return json({
        error: "Gemini AI is not configured yet. Add GEMINI_API_KEY as a Cloudflare Pages production secret.",
      }, 503);
    }

    const body = await request.json();
    const prompt = clean(body?.prompt, 3000);
    const mode = clean(body?.mode, 40) || "explain";
    const contextTopic = clean(body?.contextTopic, 200);
    const revealFull = Boolean(body?.revealFull);
    const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

    if (!prompt) return json({ error: "Please enter a cybersecurity question or topic." }, 400);

    let learnerAdaptiveContext = "";
    let performanceSummary = null;
    const authHeader = request.headers.get("Authorization") || "";
    let user = null;

    if (authHeader.startsWith("Bearer ")) {
      const token = await verifyToken(authHeader.slice(7).trim(), env.SESSION_SECRET);
      if (token) {
        user = await env.cyberquest.prepare(
          "SELECT id, role FROM users WHERE id = ?",
        ).bind(token.uid).first();
      }
    }

    if (user) {
      const adaptive = await getLearnerContext(env.cyberquest, user.id);
      learnerAdaptiveContext = adaptive.context;
      performanceSummary = adaptive.performanceSummary;
    }

    const config = await env.cyberquest.prepare(
      "SELECT model, thinking_level, hint_first_mode, custom_system_directive FROM ai_config WHERE id = ?",
    ).bind("default").first();

    const allowedModels = new Set(["gemini-4-hydrogen", "gemini-3.5-flash-lite"]);
    const model = allowedModels.has(config?.model) ? config.model : "gemini-4-hydrogen";
    const thinkingLevel = ["low", "medium", "high"].includes(config?.thinking_level)
      ? config.thinking_level
      : "medium";
    const hintFirst = config ? Boolean(config.hint_first_mode) : true;
    const customDirective = clean(config?.custom_system_directive, 1000);

    const systemInstruction = [
      "You are the CyberQuest AI Cybersecurity Tutor teaching learners from absolute beginner to master level.",
      "Teach concepts step by step with technical accuracy, clear examples, and defensive ethics.",
      "Restrict offensive security guidance to authorized isolated labs and educational defense.",
      hintFirst && !revealFull
        ? "For hints and wrong-answer help, guide the learner progressively and ask a guiding question before revealing a complete solution, unless they explicitly request the full explanation."
        : "Provide a thorough step-by-step explanation including root cause, command breakdown, and secure remediation.",
      mode === "practice-question"
        ? "Create one or two original hands-on practice questions calibrated to the learner's tier and weak topics, with a code, log, hex, or packet artifact."
        : "",
      mode === "weak-topics" || mode === "study-plan"
        ? "Diagnose weak or low-coverage topics using learner telemetry and provide a concise actionable revision drill."
        : "",
      learnerAdaptiveContext,
      contextTopic ? `Current learning context: ${contextTopic}.` : "",
      `Requested tutoring mode: ${mode}.`,
      customDirective,
    ].filter(Boolean).join(" ");

    const transcript = history.map((message) => {
      const role = message?.role === "assistant" ? "Tutor" : "Student";
      return `${role}: ${clean(message?.content, 1000)}`;
    }).join("\n");
    const input = transcript ? `${transcript}\nStudent: ${prompt}` : prompt;

    const modelCandidates = model === "gemini-3.5-flash-lite"
      ? ["gemini-3.5-flash-lite"]
      : [model, "gemini-3.5-flash-lite"];
    let upstream;
    let result = {};
    let usedModel = model;

    for (let attempt = 0; attempt < modelCandidates.length; attempt++) {
      usedModel = modelCandidates[attempt];
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      try {
        upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
            "Api-Revision": "2026-05-20",
          },
          body: JSON.stringify({
            model: usedModel,
            input,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: thinkingLevel },
            store: false,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      result = await upstream.json().catch(() => ({}));
      if (upstream.ok) break;

      const canFallback = (upstream.status === 503 || upstream.status === 504) &&
        attempt < modelCandidates.length - 1;
      if (canFallback) {
        console.warn("Gemini primary model unavailable; trying fallback model.", {
          primaryModel: model,
          fallbackModel: modelCandidates[attempt + 1],
          httpStatus: upstream.status,
        });
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }

      console.error("Gemini API request failed:", upstream.status, result?.error?.status || "unknown");
      if (upstream.status === 401 || upstream.status === 403) {
        return json({ error: "Gemini rejected the API key. Check the GEMINI_API_KEY secret in Cloudflare." }, 502);
      }
      if (upstream.status === 429) {
        return json({ error: "Gemini rate limit reached. Please wait a moment and try again." }, 429);
      }
      if (upstream.status === 503 || upstream.status === 504) {
        return json({ error: "Gemini is temporarily overloaded or unavailable on both the primary and fallback models. Please try again in a minute." }, 503);
      }
      const providerCode = clean(result?.error?.status || result?.error?.code || "unknown", 80);
      console.error("Gemini API diagnostic:", { httpStatus: upstream.status, providerCode });
      return json({
        error: `Gemini request failed (HTTP ${upstream.status}, ${providerCode}). Please share this error code with support.`,
      }, 502);
    }

    if (!upstream?.ok) {
      return json({ error: "Gemini could not complete the request. Please try again shortly." }, 502);
    }

    const reply = typeof result.output_text === "string" ? result.output_text.trim() : "";
    if (!reply) {
      return json({ error: "The AI Tutor returned an empty response. Please try rephrasing your question." }, 502);
    }

    return json({
      reply,
      model: usedModel,
      hintFirstApplied: hintFirst && !revealFull,
      performanceSummary,
    });
  } catch (error) {
    console.error("CyberQuest AI Tutor error:", error);
    return json({
      error: error?.name === "AbortError"
        ? "Gemini took too long to respond. Please try again."
        : "The AI Tutor encountered a server error. Please try again.",
    }, 500);
  }
}
