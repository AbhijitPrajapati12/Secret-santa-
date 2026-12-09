import { Env, json, normalize, clean, randomId, makePairs } from "../server/util";

async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

// POST /api/rooms  { names } -> { roomId, hostToken }
async function createRoom(request: Request, env: Env) {
  const body = await readJson<{ names?: unknown; roomName?: unknown }>(request);
  if (!body || !Array.isArray(body.names)) return json({ error: "names must be a list" }, 400);

  const roomName = typeof body.roomName === "string" ? clean(body.roomName) : "";
  if (!roomName) return json({ error: "Give your room a name" }, 400);
  if (roomName.length > 60) return json({ error: "Room name must be under 60 characters" }, 400);

  const names = body.names
    .filter((n): n is string => typeof n === "string")
    .map(clean)
    .filter(Boolean);

  if (names.length < 4) return json({ error: "Add at least 4 participants" }, 400);
  if (names.length % 2 !== 0) return json({ error: "Number of participants must be even" }, 400);
  if (names.length > 100) return json({ error: "Max 100 participants" }, 400);
  if (names.some((n) => n.length > 50)) return json({ error: "Names must be under 50 characters" }, 400);

  const norms = names.map(normalize);
  const dupes = norms.filter((n, i) => norms.indexOf(n) !== i);
  if (dupes.length) return json({ error: `Duplicate name: ${dupes[0]}` }, 400);

  const roomId = randomId(10);
  const hostToken = crypto.randomUUID();
  const pairs = makePairs(names);

  await env.DB.batch([
    env.DB.prepare("INSERT INTO rooms (id, name, host_token, created_at) VALUES (?, ?, ?, ?)").bind(
      roomId,
      roomName,
      hostToken,
      Date.now()
    ),
    ...names.map((name) =>
      env.DB.prepare("INSERT INTO participants (room_id, name, norm, giftee) VALUES (?, ?, ?, ?)").bind(
        roomId,
        name,
        normalize(name),
        pairs.get(name)!
      )
    ),
  ]);

  return json({ roomId, hostToken }, 201);
}

// GET /api/rooms/:id -> { roomName, participants, revealed }  (names only, never pairings)
async function getRoom(roomId: string, env: Env) {
  const room = await env.DB.prepare("SELECT name FROM rooms WHERE id = ?").bind(roomId).first<{ name: string }>();
  if (!room) return json({ error: "Room not found" }, 404);
  const { results } = await env.DB.prepare(
    "SELECT name, revealed_at FROM participants WHERE room_id = ? ORDER BY rowid"
  )
    .bind(roomId)
    .all<{ name: string; revealed_at: number | null }>();
  return json({
    roomName: room.name,
    participants: results.map((r) => r.name),
    revealed: results.filter((r) => r.revealed_at !== null).map((r) => r.name),
  });
}

// POST /api/rooms/:id/reveal { name } -> { name, giftee }  (one-time only)
async function reveal(roomId: string, request: Request, env: Env) {
  const body = await readJson<{ name?: unknown }>(request);
  if (!body || typeof body.name !== "string" || !body.name.trim()) {
    return json({ error: "Enter your name" }, 400);
  }
  const norm = normalize(body.name);

  // Atomically claim: only succeeds if not revealed yet
  const row = await env.DB.prepare(
    `UPDATE participants SET revealed_at = ?
     WHERE room_id = ? AND norm = ? AND revealed_at IS NULL
     RETURNING name, giftee`
  )
    .bind(Date.now(), roomId, norm)
    .first<{ name: string; giftee: string }>();

  if (row) return json({ name: row.name, giftee: row.giftee });

  const existing = await env.DB.prepare("SELECT name FROM participants WHERE room_id = ? AND norm = ?")
    .bind(roomId, norm)
    .first<{ name: string }>();
  if (existing) return json({ error: `${existing.name} has already drawn their Secret Santa.` }, 409);

  const room = await env.DB.prepare("SELECT 1 FROM rooms WHERE id = ?").bind(roomId).first();
  if (!room) return json({ error: "Room not found" }, 404);

  return json({ error: "That name isn't on the participant list. Check the spelling." }, 404);
}

// GET /api/rooms/:id/status  (x-host-token) -> { participants: { name, revealed }[] }
async function status(roomId: string, request: Request, env: Env) {
  const token = request.headers.get("x-host-token") ?? "";
  const room = await env.DB.prepare("SELECT name, host_token FROM rooms WHERE id = ?")
    .bind(roomId)
    .first<{ name: string; host_token: string }>();

  if (!room) return json({ error: "Room not found" }, 404);
  if (room.host_token !== token) return json({ error: "Not authorised" }, 403);

  const { results } = await env.DB.prepare(
    "SELECT name, revealed_at FROM participants WHERE room_id = ? ORDER BY rowid"
  )
    .bind(roomId)
    .all<{ name: string; revealed_at: number | null }>();

  return json({
    roomName: room.name,
    participants: results.map((r) => ({ name: r.name, revealed: r.revealed_at !== null })),
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const m = request.method;

    if (pathname === "/api/rooms" && m === "POST") return createRoom(request, env);

    const room = pathname.match(/^\/api\/rooms\/([a-z0-9]+)(\/reveal|\/status)?\/?$/);
    if (room) {
      const [, id, action] = room;
      if (!action && m === "GET") return getRoom(id, env);
      if (action === "/reveal" && m === "POST") return reveal(id, request, env);
      if (action === "/status" && m === "GET") return status(id, request, env);
    }

    if (pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);

    // Everything else → the React app (SPA fallback handled by assets config)
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
