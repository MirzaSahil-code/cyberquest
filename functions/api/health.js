
export async function onRequestGet({ env }) {
  try {
    const tables = await env.DB
      .prepare(
        "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf_%'"
      )
      .first();

    const users = await env.DB
      .prepare("SELECT COUNT(*) AS count FROM users")
      .first();

    return Response.json({
      ok: true,
      message: "CyberQuest D1 connected successfully!",
      applicationTables: Number(tables?.count ?? 0),
      users: Number(users?.count ?? 0)
    });
  } catch (error) {
    console.error("D1 connection error:", error);

    return Response.json(
      {
        ok: false,
        message: "D1 connection failed"
      },
      { status: 500 }
    );
  }
}
