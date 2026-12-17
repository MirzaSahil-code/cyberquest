
export async function onRequestGet({ env }) {
  const db = env?.cyberquest;

  if (!db) {
    return Response.json({
      ok: false,
      stage: "binding",
      message: "D1 binding 'cyberquest' not available"
    }, { status: 500 });
  }

  try {
    const tables = await db.prepare(`
      SELECT COUNT(*) AS count
      FROM sqlite_master
      WHERE type = 'table'
        AND name NOT LIKE '_cf_%'
    `).first();

    const users = await db.prepare(
      "SELECT COUNT(*) AS count FROM users"
    ).first();

    return Response.json({
      ok: true,
      message: "CyberQuest D1 connected successfully!",
      applicationTables: Number(tables?.count ?? 0),
      users: Number(users?.count ?? 0)
    });
  } catch (error) {
    return Response.json({
      ok: false,
      stage: "database-query",
      errorMessage: error?.message || String(error)
    }, { status: 500 });
  }
}
