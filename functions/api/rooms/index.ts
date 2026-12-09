import { Env, json, normalize, clean, randomId, makePairs } from "../../../server/util";

// POST /api/rooms  { names: string[] }  -> { roomId, hostToken }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { names?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  if (!Array.isArray(body.names)) return json({ error: "names must be a list" }, 400);

  const names = body.names
    .filter((n): n is string => typeof n === "string")
    .map(clean)
    .filter(Boolean);

  if (names.length < 3) return json({ error: "Add at least 3 participants" }, 400);
  if (names.length > 100) return json({ error: "Max 100 participants" }, 400);
  if (names.some((n) => n.length > 50)) return json({ error: "Names must be under 50 characters" }, 400);

  const norms = names.map(normalize);
  const dupes = norms.filter((n, i) => norms.indexOf(n) !== i);
  if (dupes.length) return json({ error: `Duplicate name: ${dupes[0]}` }, 400);

  const roomId = randomId(10);
  const hostToken = crypto.randomUUID();
  const pairs = makePairs(names);

  await env.DB.batch([
    env.DB.prepare("INSERT INTO rooms (id, host_token, created_at) VALUES (?, ?, ?)").bind(
      roomId,
      hostToken,
      Date.now()
    ),
    ...names.map((name) =>
      env.DB.prepare(
        "INSERT INTO participants (room_id, name, norm, giftee) VALUES (?, ?, ?, ?)"
      ).bind(roomId, name, normalize(name), pairs.get(name)!)
    ),
  ]);

  return json({ roomId, hostToken }, 201);
};
