# 🎅 Secret Santa

No sign-up Secret Santa draw. The host adds names, shares a link, and each person types their name to reveal who they're gifting, **once**.

**Stack:** React + TypeScript + Vite · Cloudflare Pages + Pages Functions · D1

## How it works

1. Host adds participant names → **Generate room**. Pairings are decided server-side right away (single shuffled circle, so nobody gets themselves).
2. Host enters their own name → sees their match with an unwrap animation.
3. Host shares the invite (link + list of names).
4. Each person opens the link, types their name (case and spaces are ignored) → reveal. **Each name can be revealed only once.**
5. Host's private link (`/r/<id>/host#t=<token>`) shows who has revealed, never who got whom.

## Deploy (Cloudflare Pages Git integration)

One-time setup:

1. **Create the D1 database**
   ```bash
   npx wrangler login
   npx wrangler d1 create secret-santa-db
   ```
   Copy the `database_id` it prints into `wrangler.toml`, then commit.

2. **Create the tables**
   ```bash
   npm run db:init:remote
   ```

3. **Connect the repo:** Cloudflare dashboard → Workers & Pages → Create → Pages → *Connect to Git* → pick this repo.
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`

4. **Bind the database** (if it's not picked up from `wrangler.toml`): Project → Settings → Bindings → Add → D1 database → variable name `DB` → `secret-santa-db`. Redeploy.

After that, every push to `main` auto-deploys.

## Run locally

```bash
npm install
npm run db:init:local
npm run build && npm run preview   # http://localhost:8788
```

## API

| Method | Path | Body / header | Returns |
|---|---|---|---|
| POST | `/api/rooms` | `{ names: string[] }` | `{ roomId, hostToken }` |
| GET | `/api/rooms/:id` | | `{ participants: string[] }` |
| POST | `/api/rooms/:id/reveal` | `{ name }` | `{ name, giftee }` (409 if already revealed) |
| GET | `/api/rooms/:id/status` | `x-host-token` header | `{ participants: { name, revealed }[] }` |
