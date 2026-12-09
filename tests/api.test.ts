/**
 * API integration tests. Run against a server:
 *   npx wrangler dev   (in another terminal, after `npm run db:init:local`)
 *   API_URL=http://localhost:8787 npm test
 */
import { describe, it, expect } from "vitest";

const BASE = process.env.API_URL;
const d = BASE ? describe : describe.skip;

const post = (path: string, body: unknown, raw = false) =>
  fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });

const createRoom = async (names: string[], roomName = "Test Room") => {
  const res = await post("/api/rooms", { roomName, names });
  expect(res.status).toBe(201);
  return (await res.json()) as { roomId: string; hostToken: string };
};

const NAMES = ["Abhijit", "Priya", "Rahul Sharma", "Neha"];

d("POST /api/rooms validation", () => {
  const cases: [string, unknown, number, RegExp][] = [
    ["missing names", { roomName: "x" }, 400, /names must be a list/],
    ["names not array", { roomName: "x", names: "A,B" }, 400, /names must be a list/],
    ["missing room name", { names: NAMES }, 400, /room a name/],
    ["blank room name", { roomName: "   ", names: NAMES }, 400, /room a name/],
    ["room name too long", { roomName: "x".repeat(61), names: NAMES }, 400, /under 60/],
    ["too few (2)", { roomName: "x", names: ["A", "B"] }, 400, /at least 4/],
    ["odd count", { roomName: "x", names: ["A", "B", "C", "D", "E"] }, 400, /even/],
    ["duplicates (case/space)", { roomName: "x", names: ["A", " a ", "B", "C"] }, 400, /Duplicate/],
    ["name too long", { roomName: "x", names: ["A", "B", "C", "D".repeat(51)] }, 400, /under 50/],
    ["over 100", { roomName: "x", names: Array.from({ length: 102 }, (_, i) => `P${i}`) }, 400, /Max 100/],
    ["blank names ignored → too few", { roomName: "x", names: ["A", "B", " ", ""] }, 400, /at least 4/],
  ];

  it.each(cases)("%s", async (_label, body, status, msg) => {
    const res = await post("/api/rooms", body);
    expect(res.status).toBe(status);
    expect((await res.json()).error).toMatch(msg);
  });

  it("rejects invalid JSON", async () => {
    const res = await post("/api/rooms", "{not json", true);
    expect(res.status).toBe(400);
  });

  it("accepts exactly 100 participants", async () => {
    const { roomId } = await createRoom(Array.from({ length: 100 }, (_, i) => `P${i}`));
    expect(roomId).toMatch(/^[a-z0-9]{10}$/);
  });

  it("trims and keeps host's casing", async () => {
    const { roomId } = await createRoom(["  Abhijit  ", "priya", "RAHUL   sharma", "Neha"], "  Office   Party ");
    const room = await (await fetch(`${BASE}/api/rooms/${roomId}`)).json();
    expect(room.roomName).toBe("Office Party");
    expect(room.participants).toEqual(["Abhijit", "priya", "RAHUL sharma", "Neha"]);
  });
});

d("GET /api/rooms/:id", () => {
  it("returns names in entry order and never the pairings", async () => {
    const { roomId } = await createRoom(NAMES);
    const res = await fetch(`${BASE}/api/rooms/${roomId}`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({ roomName: "Test Room", participants: NAMES, revealed: [] });
    expect(JSON.stringify(body)).not.toMatch(/giftee|host_token|hostToken/);
  });

  it("404 for unknown room", async () => {
    const res = await fetch(`${BASE}/api/rooms/doesnotexist`);
    expect(res.status).toBe(404);
  });

  it("does not leak pairing via cache headers", async () => {
    const { roomId } = await createRoom(NAMES);
    const res = await fetch(`${BASE}/api/rooms/${roomId}`);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

d("POST /api/rooms/:id/reveal", () => {
  it("full room: every person reveals once, result is a valid derangement", async () => {
    const { roomId } = await createRoom(NAMES);
    const results = new Map<string, string>();
    for (const n of NAMES) {
      const res = await post(`/api/rooms/${roomId}/reveal`, { name: n });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.name).toBe(n);
      results.set(body.name, body.giftee);
    }
    for (const [g, r] of results) expect(g).not.toBe(r);
    expect([...results.values()].sort()).toEqual([...NAMES].sort());
  });

  it("forgiving match: case and spacing", async () => {
    const { roomId } = await createRoom(NAMES);
    const res = await post(`/api/rooms/${roomId}/reveal`, { name: "  rAHUL    sharma " });
    expect(res.status).toBe(200);
    expect((await res.json()).name).toBe("Rahul Sharma");
  });

  it("second reveal of same name is blocked (409)", async () => {
    const { roomId } = await createRoom(NAMES);
    expect((await post(`/api/rooms/${roomId}/reveal`, { name: "Neha" })).status).toBe(200);
    const res = await post(`/api/rooms/${roomId}/reveal`, { name: "neha" });
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.giftee).toBeUndefined();
    expect(body.error).toBe("Neha has already drawn their Secret Santa.");
    const room = await (await fetch(`${BASE}/api/rooms/${roomId}`)).json();
    expect(room.revealed).toEqual(["Neha"]);
  });

  it("10 simultaneous reveals of one name → exactly one succeeds", async () => {
    const { roomId } = await createRoom(NAMES);
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => post(`/api/rooms/${roomId}/reveal`, { name: "Priya" }))
    );
    const codes = responses.map((r) => r.status).sort();
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(9);
  });

  it("name not on list → 404 with helpful message", async () => {
    const { roomId } = await createRoom(NAMES);
    const res = await post(`/api/rooms/${roomId}/reveal`, { name: "Bob" });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toMatch(/isn't on the participant list/);
  });

  it("partial name does not match", async () => {
    const { roomId } = await createRoom(NAMES);
    expect((await post(`/api/rooms/${roomId}/reveal`, { name: "Rahul" })).status).toBe(404);
  });

  it("names from another room are not accepted", async () => {
    const a = await createRoom(NAMES);
    const b = await createRoom(["W", "X", "Y", "Z"]);
    expect((await post(`/api/rooms/${b.roomId}/reveal`, { name: "Abhijit" })).status).toBe(404);
    expect((await post(`/api/rooms/${a.roomId}/reveal`, { name: "Abhijit" })).status).toBe(200);
  });

  it("unknown room → 404 Room not found", async () => {
    const res = await post(`/api/rooms/nosuchroom1/reveal`, { name: "Abhijit" });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toMatch(/Room not found/);
  });

  it.each([[{}], [{ name: "" }], [{ name: "   " }], [{ name: 123 }]])("bad body %j → 400", async (body) => {
    const { roomId } = await createRoom(NAMES);
    expect((await post(`/api/rooms/${roomId}/reveal`, body)).status).toBe(400);
  });

  it("SQL-ish input is treated as plain text", async () => {
    const { roomId } = await createRoom(NAMES);
    const res = await post(`/api/rooms/${roomId}/reveal`, { name: "' OR '1'='1" });
    expect(res.status).toBe(404);
  });
});

d("GET /api/rooms/:id/status", () => {
  it("requires the host token", async () => {
    const { roomId } = await createRoom(NAMES);
    expect((await fetch(`${BASE}/api/rooms/${roomId}/status`)).status).toBe(403);
    const wrong = await fetch(`${BASE}/api/rooms/${roomId}/status`, { headers: { "x-host-token": "nope" } });
    expect(wrong.status).toBe(403);
  });

  it("another room's token does not work", async () => {
    const a = await createRoom(NAMES);
    const b = await createRoom(NAMES);
    const res = await fetch(`${BASE}/api/rooms/${a.roomId}/status`, { headers: { "x-host-token": b.hostToken } });
    expect(res.status).toBe(403);
  });

  it("tracks reveals and never exposes pairings", async () => {
    const { roomId, hostToken } = await createRoom(NAMES);
    await post(`/api/rooms/${roomId}/reveal`, { name: "Priya" });
    const res = await fetch(`${BASE}/api/rooms/${roomId}/status`, { headers: { "x-host-token": hostToken } });
    const body = await res.json();
    expect(body.roomName).toBe("Test Room");
    expect(body.participants).toEqual([
      { name: "Abhijit", revealed: false, hasWishlist: false },
      { name: "Priya", revealed: true, hasWishlist: false },
      { name: "Rahul Sharma", revealed: false, hasWishlist: false },
      { name: "Neha", revealed: false, hasWishlist: false },
    ]);
    expect(JSON.stringify(body)).not.toMatch(/giftee/);
  });
});

d("routing", () => {
  it.each([
    ["GET", "/api/rooms"],
    ["PUT", "/api/rooms"],
    ["GET", "/api/rooms/abc/reveal"],
    ["POST", "/api/rooms/abc/status"],
    ["GET", "/api/whatever"],
  ])("%s %s → 404 JSON", async (method, path) => {
    const res = await fetch(`${BASE}${path}`, { method });
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/json/);
  });

  it.each(["/", "/r/abc123", "/r/abc123/host"])("SPA route %s serves the app", async (path) => {
    const res = await fetch(`${BASE}${path}`, { headers: { accept: "text/html", "sec-fetch-mode": "navigate" } });
    expect(res.status).toBe(200);
    expect(await res.text()).toMatch(/<div id="root">/);
  });
});

d("wishlists", () => {
  const reveal = async (roomId: string, name: string, wishlist?: string) => {
    const res = await post(`/api/rooms/${roomId}/reveal`, { name, wishlist });
    expect(res.status).toBe(200);
    return (await res.json()) as {
      name: string; giftee: string; token: string; myWishlist: string; gifteeWishlist: string;
    };
  };
  const me = (roomId: string, token?: string) =>
    fetch(`${BASE}/api/rooms/${roomId}/me`, { headers: token ? { "x-participant-token": token } : {} });
  const put = (roomId: string, token: string, wishlist: unknown) =>
    fetch(`${BASE}/api/rooms/${roomId}/wishlist`, {
      method: "PUT",
      headers: { "content-type": "application/json", "x-participant-token": token },
      body: JSON.stringify({ wishlist }),
    });

  it("wishlist written before revealing is saved; reveal returns a private token", async () => {
    const { roomId } = await createRoom(NAMES);
    const r = await reveal(roomId, "Priya", "  Books, chocolate  ");
    expect(r.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.myWishlist).toBe("Books, chocolate");
  });

  it("only your Secret Santa sees your wishlist", async () => {
    const { roomId } = await createRoom(NAMES);
    const all = new Map<string, Awaited<ReturnType<typeof reveal>>>();
    for (const n of NAMES) all.set(n, await reveal(roomId, n, `wish of ${n}`));
    for (const [, r] of all) {
      // revealed in order, so check via /me which always reflects current state
      const view = await (await me(roomId, r.token)).json();
      expect(view.gifteeWishlist).toBe(`wish of ${r.giftee}`);
      expect(view.myWishlist).toBe(`wish of ${r.name}`);
      expect(Object.keys(view).sort()).toEqual(["giftee", "gifteeWishlist", "myWishlist", "name"]);
    }
  });

  it("editing after reveal is visible to your Santa", async () => {
    const { roomId } = await createRoom(NAMES);
    const a = await reveal(roomId, "Abhijit");
    const target = a.giftee;
    expect(a.gifteeWishlist).toBe("");
    const t = await reveal(roomId, target);
    const saved = await put(roomId, t.token, "  A red scarf ");
    expect(saved.status).toBe(200);
    expect((await saved.json()).myWishlist).toBe("A red scarf");
    expect((await (await me(roomId, a.token)).json()).gifteeWishlist).toBe("A red scarf");
    // clearing works too
    await put(roomId, t.token, "");
    expect((await (await me(roomId, a.token)).json()).gifteeWishlist).toBe("");
  });

  it("wishlists never appear in public room info or host status", async () => {
    const { roomId, hostToken } = await createRoom(NAMES);
    await reveal(roomId, "Neha", "SECRET-WISH");
    const pub = await (await fetch(`${BASE}/api/rooms/${roomId}`)).text();
    const st = await (await fetch(`${BASE}/api/rooms/${roomId}/status`, { headers: { "x-host-token": hostToken } })).text();
    expect(pub).not.toMatch(/SECRET-WISH|wishlist|token/i);
    expect(st).not.toMatch(/SECRET-WISH|"wishlist"|token/);
    // host sees only a yes/no flag
    const neha = JSON.parse(st).participants.find((p: { name: string }) => p.name === "Neha");
    expect(neha.hasWishlist).toBe(true);
  });

  it("/me and PUT need a valid token for this room", async () => {
    const a = await createRoom(NAMES);
    const b = await createRoom(NAMES);
    const rb = await reveal(b.roomId, "Abhijit");
    expect((await me(a.roomId)).status).toBe(403);
    expect((await me(a.roomId, "nope")).status).toBe(403);
    expect((await me(a.roomId, rb.token)).status).toBe(403); // other room's token
    expect((await put(a.roomId, "nope", "x")).status).toBe(403);
    expect((await put(a.roomId, rb.token, "x")).status).toBe(403);
    expect((await me(b.roomId, rb.token)).status).toBe(200);
  });

  it("validates wishlist length and type", async () => {
    const { roomId } = await createRoom(NAMES);
    expect((await post(`/api/rooms/${roomId}/reveal`, { name: "Abhijit", wishlist: "x".repeat(501) })).status).toBe(400);
    expect((await post(`/api/rooms/${roomId}/reveal`, { name: "Abhijit", wishlist: 42 })).status).toBe(400);
    // failed validation must not consume the one-time reveal
    const r = await reveal(roomId, "Abhijit", "x".repeat(500));
    expect(r.myWishlist).toHaveLength(500);
    expect((await put(roomId, r.token, "y".repeat(501))).status).toBe(400);
    expect((await put(roomId, r.token, { a: 1 })).status).toBe(400);
  });

  it("a failed duplicate reveal can't overwrite someone's wishlist", async () => {
    const { roomId } = await createRoom(NAMES);
    const p = await reveal(roomId, "Priya", "original");
    await post(`/api/rooms/${roomId}/reveal`, { name: "Priya", wishlist: "hijacked" });
    expect((await (await me(roomId, p.token)).json()).myWishlist).toBe("original");
  });
});

d("host wishlist flags", () => {
  it("flags update when wishlists are added, edited to empty, and blank text counts as none", async () => {
    const { roomId, hostToken } = await createRoom(NAMES);
    const flags = async () =>
      Object.fromEntries(
        (await (await fetch(`${BASE}/api/rooms/${roomId}/status`, { headers: { "x-host-token": hostToken } })).json())
          .participants.map((p: { name: string; hasWishlist: boolean }) => [p.name, p.hasWishlist])
      );
    const a = await (await post(`/api/rooms/${roomId}/reveal`, { name: "Abhijit", wishlist: "Books" })).json();
    await post(`/api/rooms/${roomId}/reveal`, { name: "Priya", wishlist: "    " });
    expect(await flags()).toEqual({ Abhijit: true, Priya: false, "Rahul Sharma": false, Neha: false });
    await fetch(`${BASE}/api/rooms/${roomId}/wishlist`, {
      method: "PUT",
      headers: { "content-type": "application/json", "x-participant-token": a.token },
      body: JSON.stringify({ wishlist: "" }),
    });
    expect((await flags()).Abhijit).toBe(false);
  });
});
