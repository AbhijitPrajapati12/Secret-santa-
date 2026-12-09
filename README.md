# 🎅 Secret Santa

No sign-up Secret Santa draw. The host adds names, shares a link, and each person types their name to reveal who they're gifting, **once**.

**Stack:** React + TypeScript + Vite · Cloudflare Worker (static assets + API) · D1

## How it works

1. Host adds participant names → **Generate room**. Pairings are decided server-side right away (single shuffled circle, so nobody gets themselves).
2. Host enters their own name → sees their match with an unwrap animation.
3. Host shares the invite (link + list of names).
4. Each person opens the link, types their name (case and spaces are ignored) → reveal. **Each name can be revealed only once.**
5. Host's private link (`/r/<id>/host#t=<token>`) shows who has revealed, never who got whom.

## Deploy (Cloudflare Workers, Git integration)

Already connected: every push to `main` builds and deploys the `secret-santa` Worker.
`wrangler.toml` runs `npm run build` before deploy, serves `dist/` as static assets and routes `/api/*` to `worker/index.ts`.

Fresh setup elsewhere:
1. `npx wrangler d1 create secret-santa-db` → put the id in `wrangler.toml`
2. `npm run db:init:remote`
3. Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick this repo (deploy command: `npx wrangler deploy`)

## Run locally

```bash
npm install
npm run db:init:local
npm run preview   # http://localhost:8787
```

## API

| Method | Path | Body / header | Returns |
|---|---|---|---|
| POST | `/api/rooms` | `{ names: string[] }` | `{ roomId, hostToken }` |
| GET | `/api/rooms/:id` | | `{ participants: string[] }` |
| POST | `/api/rooms/:id/reveal` | `{ name, wishlist? }` | `{ name, giftee, token, myWishlist, gifteeWishlist }` (409 if already revealed) |
| GET | `/api/rooms/:id/status` | `x-host-token` header | `{ participants: { name, revealed }[] }` |
| GET | `/api/rooms/:id/me` | `x-participant-token` header | `{ name, giftee, myWishlist, gifteeWishlist }` |
| PUT | `/api/rooms/:id/wishlist` | `x-participant-token`, `{ wishlist }` | `{ myWishlist }` |

**Wishlists:** optional, up to 500 chars, written before or after revealing. Reveal returns a private `token` (kept in the browser) that lets that person edit their wishlist and see their match's wishlist. A wishlist is only ever returned to that person's Secret Santa.

## Testing

```bash
npm test                                   # unit tests (pairing logic, name matching)

# API + browser tests need a local server
npm run db:init:local && npx wrangler dev  # terminal 1
API_URL=http://localhost:8787 npm test     # terminal 2: 68 unit + API tests
pip install playwright && playwright install chromium
python tests/e2e.py http://localhost:8787  # 20 multi-user browser scenarios
```
