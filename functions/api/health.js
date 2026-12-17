
export async function onRequestGet({ env }) {
  // Connect using your actual Cloudflare D1 binding name
  const db = env?.cyberquest;

  // Step 1: Check D1 binding
  if (!db) {
    return Response.json({
      ok: false,
      stage: "binding",
      message: "D1 binding 'cyberquest' is not available. Check your Cloudflare Pages settings."
    }, { status: 500 });
  }

  // Step 2: Test database connection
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
      database: "cyberquest",
      applicationTables: Number(tables?.count ?? 0),
      users: Number(users?.count ?? 0)
    });

  } catch (error) {
    console.error("D1 diagnostic error:", error);

    return Response.json({
      ok: false,
      stage: "database-query",
      errorName: error?.name || "Unknown",
      errorMessage: error?.message || String(error)
    }, { status: 500 });
  }
}
