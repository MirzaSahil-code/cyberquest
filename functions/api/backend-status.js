
export async function onRequestGet({ env }) {
  try {
    const db = env.cyberquest;

    if (!db) {
      return Response.json({ ok: false, error: "D1 binding missing" }, { status: 500 });
    }

    const result = await db.prepare(
      "SELECT COUNT(*) AS total FROM users"
    ).first();

    return Response.json({
      ok: true,
      message: "CyberQuest backend is responding!",
      database: "cyberquest",
      users: Number(result?.total || 0)
    });
  } catch (error) {
    return Response.json({
      ok: false,
      error: error.message
    }, { status: 500 });
  }
}
