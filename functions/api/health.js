
export async function onRequestGet({ env }) {
  // Step 1: Check whether the D1 binding exists
  if (!env?.DB) {
    return Response.json({
      ok: false,
      stage: "binding",
      message: "DB binding is missing in this deployment"
    }, { status: 500 });
  }

  // Step 2: Test database queries
  try {
    const tables = await env.DB.prepare(`
      SELECT COUNT(*) AS count
      FROM sqlite_master
      WHERE type = 'table'
        AND name NOT LIKE '_cf_%'
    `).first();

    const users = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM users"
    ).first();

    return Response.json({
      ok: true,
      message: "CyberQuest D1 connected!",
      applicationTables: tables.count,
      users: users.count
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
