import { Env, json } from "../../../../server/util";

// GET /api/rooms/:id/status   header: x-host-token
// -> { participants: { name, revealed }[] }   (never shows who got whom)
export const onRequestGet: PagesFunction<Env> = async ({ params, request, env }) => {
  const roomId = String(params.id);
  const token = request.headers.get("x-host-token") ?? "";

  const room = await env.DB.prepare("SELECT host_token FROM rooms WHERE id = ?")
    .bind(roomId)
    .first<{ host_token: string }>();

  if (!room) return json({ error: "Room not found" }, 404);
  if (room.host_token !== token) return json({ error: "Not authorised" }, 403);

  const { results } = await env.DB.prepare(
    "SELECT name, revealed_at FROM participants WHERE room_id = ? ORDER BY rowid"
  )
    .bind(roomId)
    .all<{ name: string; revealed_at: number | null }>();

  return json({
    participants: results.map((r) => ({ name: r.name, revealed: r.revealed_at !== null })),
  });
};
