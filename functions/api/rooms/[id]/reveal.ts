import { Env, json, normalize } from "../../../../server/util";

// POST /api/rooms/:id/reveal  { name } -> { name, giftee }   (one-time only)
export const onRequestPost: PagesFunction<Env> = async ({ params, request, env }) => {
  const roomId = String(params.id);
  let body: { name?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (typeof body.name !== "string" || !body.name.trim()) {
    return json({ error: "Enter your name" }, 400);
  }
  const norm = normalize(body.name);

  // Atomically claim the reveal: only succeeds if not revealed yet
  const row = await env.DB.prepare(
    `UPDATE participants SET revealed_at = ?
     WHERE room_id = ? AND norm = ? AND revealed_at IS NULL
     RETURNING name, giftee`
  )
    .bind(Date.now(), roomId, norm)
    .first<{ name: string; giftee: string }>();

  if (row) return json({ name: row.name, giftee: row.giftee });

  // Figure out why it failed
  const existing = await env.DB.prepare(
    "SELECT revealed_at FROM participants WHERE room_id = ? AND norm = ?"
  )
    .bind(roomId, norm)
    .first<{ revealed_at: number | null }>();

  if (existing) return json({ error: "This name has already been revealed." }, 409);

  const room = await env.DB.prepare("SELECT id FROM rooms WHERE id = ?").bind(roomId).first();
  if (!room) return json({ error: "Room not found" }, 404);

  return json({ error: "That name isn't on the participant list. Check the spelling." }, 404);
};
