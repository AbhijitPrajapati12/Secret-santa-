import { Env, json } from "../../../../server/util";

// GET /api/rooms/:id -> { participants: string[] }  (names only, never pairings)
export const onRequestGet: PagesFunction<Env> = async ({ params, env }) => {
  const roomId = String(params.id);
  const { results } = await env.DB.prepare(
    "SELECT name FROM participants WHERE room_id = ? ORDER BY rowid"
  )
    .bind(roomId)
    .all<{ name: string }>();

  if (!results.length) return json({ error: "Room not found" }, 404);
  return json({ participants: results.map((r) => r.name) });
};
