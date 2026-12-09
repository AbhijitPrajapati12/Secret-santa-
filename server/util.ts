export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** "  rAhul   Sharma " -> "rahul sharma" */
export const normalize = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Collapse whitespace but keep the casing the host typed */
export const clean = (name: string) => name.trim().replace(/\s+/g, " ");

export const randomId = (len = 10) => {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
};

/** Fisher–Yates shuffle, then each person gives to the next one in the circle → nobody gets themselves */
export const makePairs = (names: string[]): Map<string, string> => {
  const arr = [...names];
  const rand = crypto.getRandomValues(new Uint32Array(arr.length));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const pairs = new Map<string, string>();
  arr.forEach((giver, i) => pairs.set(giver, arr[(i + 1) % arr.length]));
  return pairs;
};
