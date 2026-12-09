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

const MAX_WISHLIST = 500;

const readWishlist = (v: unknown): string | null | Response => {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return json({ error: "Wishlist must be text" }, 400);
  const w = v.trim();
  if (w.length > MAX_WISHLIST) return json({ error: `Wishlist must be under ${MAX_WISHLIST} characters` }, 400);
  return w || null;
};

/** What a participant may see: their match + their match's wishlist + their own wishlist */
async function myView(roomId: string, me: { name: string; giftee: string; wishlist: string | null }, env: Env) {
  const giftee = await env.DB.prepare("SELECT wishlist FROM participants WHERE room_id = ? AND name = ?")
    .bind(roomId, me.giftee)
    .first<{ wishlist: string | null }>();
  return {
    name: me.name,
    giftee: me.giftee,
    myWishlist: me.wishlist ?? "",
    gifteeWishlist: giftee?.wishlist ?? "",
  };
}

// POST /api/rooms/:id/reveal { name, wishlist? } -> { name, giftee, token, myWishlist, gifteeWishlist }  (one-time only)
async function reveal(roomId: string, request: Request, env: Env) {
  const body = await readJson<{ name?: unknown; wishlist?: unknown }>(request);
  if (!body || typeof body.name !== "string" || !body.name.trim()) {
    return json({ error: "Enter your name" }, 400);
  }
  const wishlist = readWishlist(body.wishlist);
  if (wishlist instanceof Response) return wishlist;
  const norm = normalize(body.name);
  const token = crypto.randomUUID();

  // Atomically claim: only succeeds if not revealed yet
  const row = await env.DB.prepare(
    `UPDATE participants SET revealed_at = ?, token = ?, wishlist = COALESCE(?, wishlist)
     WHERE room_id = ? AND norm = ? AND revealed_at IS NULL
     RETURNING name, giftee, wishlist`
  )
    .bind(Date.now(), token, wishlist, roomId, norm)
    .first<{ name: string; giftee: string; wishlist: string | null }>();

  if (row) return json({ ...(await myView(roomId, row, env)), token });

  const existing = await env.DB.prepare("SELECT name FROM participants WHERE room_id = ? AND norm = ?")
    .bind(roomId, norm)
    .first<{ name: string }>();
  if (existing) return json({ error: `${existing.name} has already drawn their Secret Santa.` }, 409);

  const room = await env.DB.prepare("SELECT 1 FROM rooms WHERE id = ?").bind(roomId).first();
  if (!room) return json({ error: "Room not found" }, 404);

  return json({ error: "That name isn't on the participant list. Check the spelling." }, 404);
}

const findByToken = (roomId: string, request: Request, env: Env) => {
  const token = request.headers.get("x-participant-token");
  if (!token) return Promise.resolve(null);
  return env.DB.prepare("SELECT name, giftee, wishlist FROM participants WHERE room_id = ? AND token = ?")
    .bind(roomId, token)
    .first<{ name: string; giftee: string; wishlist: string | null }>();
};

// GET /api/rooms/:id/me  (x-participant-token) -> { name, giftee, myWishlist, gifteeWishlist }
async function me(roomId: string, request: Request, env: Env) {
  const row = await findByToken(roomId, request, env);
  if (!row) return json({ error: "Not authorised" }, 403);
  return json(await myView(roomId, row, env));
}

// PUT /api/rooms/:id/wishlist  (x-participant-token) { wishlist } -> { myWishlist }
async function saveWishlist(roomId: string, request: Request, env: Env) {
  const row = await findByToken(roomId, request, env);
  if (!row) return json({ error: "Not authorised" }, 403);
  const body = await readJson<{ wishlist?: unknown }>(request);
  if (!body) return json({ error: "Invalid request" }, 400);
  const wishlist = readWishlist(body.wishlist ?? "");
  if (wishlist instanceof Response) return wishlist;
  await env.DB.prepare("UPDATE participants SET wishlist = ? WHERE room_id = ? AND name = ?")
    .bind(wishlist, roomId, row.name)
    .run();
  return json({ myWishlist: wishlist ?? "" });
}

// GET /api/rooms/:id/status  (x-host-token) -> { participants: { name, revealed, hasWishlist }[] }
async function status(roomId: string, request: Request, env: Env) {
  const token = request.headers.get("x-host-token") ?? "";
  const room = await env.DB.prepare("SELECT name, host_token FROM rooms WHERE id = ?")
    .bind(roomId)
    .first<{ name: string; host_token: string }>();

  if (!room) return json({ error: "Room not found" }, 404);
  if (room.host_token !== token) return json({ error: "Not authorised" }, 403);

  const { results } = await env.DB.prepare(
    "SELECT name, revealed_at, wishlist IS NOT NULL AND wishlist != '' AS has_wishlist FROM participants WHERE room_id = ? ORDER BY rowid"
  )
    .bind(roomId)
    .all<{ name: string; revealed_at: number | null; has_wishlist: number }>();

  // Host sees only WHETHER someone added a wishlist, never what's in it
  return json({
    roomName: room.name,
    participants: results.map((r) => ({
      name: r.name,
      revealed: r.revealed_at !== null,
      hasWishlist: r.has_wishlist === 1,
    })),
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const m = request.method;

    if (pathname === "/api/rooms" && m === "POST") return createRoom(request, env);

    const room = pathname.match(/^\/api\/rooms\/([a-z0-9]+)(\/reveal|\/status|\/me|\/wishlist)?\/?$/);
    if (room) {
      const [, id, action] = room;
      if (!action && m === "GET") return getRoom(id, env);
      if (action === "/reveal" && m === "POST") return reveal(id, request, env);
      if (action === "/status" && m === "GET") return status(id, request, env);
      if (action === "/me" && m === "GET") return me(id, request, env);
      if (action === "/wishlist" && m === "PUT") return saveWishlist(id, request, env);
    }

    if (pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);

    // Everything else → the React app (SPA fallback handled by assets config)
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
