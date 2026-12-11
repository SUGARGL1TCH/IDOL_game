# Label Tycoon

**v1.2 — Pixel Idols**

A browser-playable, multiplayer-ready entertainment-company management game. Found a label,
sign and train artists, form groups, release music, promote, perform, plan an eight-week
calendar, survive market swings and chase the Starlight Awards.

**Local-first stack:** React + TypeScript + Vite + Zustand frontend, Fastify + Socket.IO
backend, Prisma + **SQLite**, no Redis, no external database. The app runs from a single
folder and serves at **http://localhost:8080**.

---

## Quick start

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm run setup
npm run dev
```

Open **http://localhost:8080**.

- Demo login: `demo@labeltycoon.dev` / `demo1234`
- Demo world invite code: `DEMO24`
- SQLite database: `apps/server/prisma/labeltycoon.db`
- Vite dev server (8080) proxies `/api` and `/socket.io` to Fastify on 3001.

### Production-style local run

```bash
npm start
```

This builds the frontend and backend, then Fastify serves both the web app and API on
**http://localhost:8080**. To run an already-built copy, use `npm run serve`.

### Docker

```bash
docker compose up --build
```

Open **http://localhost:8080**. The single `app` container runs migrations, seeds the demo
world and serves the browser app. SQLite data persists in the `sqlite_data` volume.

Optional HTTPS edge with Caddy:

```bash
DOMAIN=labels.example.com \
JWT_SECRET='a-long-random-production-secret' \
docker compose -f docker-compose.yml -f docker-compose.https.yml up --build -d
```

Caddy obtains and renews public certificates automatically. For localhost it uses Caddy's
local CA; the plain HTTP endpoint remains on port 8080.

---

## Demo account and seed

`npm run db:seed` (and Docker startup) creates:

- demo user `demo@labeltycoon.dev` / `demo1234`
- public demo world **Starlight Circuit** (`DEMO24`)
- **Aurora Sound**, with 5 artists, a formed group, a released single, future bookings and market history
- three rival AI companies: **Velvet Riot**, **Static Bloom**, **Midnight Arc**

The seed is idempotent and safe to run repeatedly.

---

## Full game loop

**Hire → Train → Form Group → Compose → Release → Promote → Perform → Schedule → Compete at Awards → Reinvest**

- **Company creation:** name, emblem, focus, preferred genre, group archetype, difficulty.
  Starting cash: Easy 150,000 Cr · Normal 100,000 Cr · Hard 75,000 Cr.
- **Roster:** deterministic talent pools, signing bonuses, salaries, traits, stamina, morale,
  loyalty and one training program per artist per week.
- **Groups:** 2–24 members, chemistry, image, hype, fandom and sub-units.
- **Studio:** singles/albums, producer tiers, budgets, concepts and server-authoritative
  quality rolls.
- **Promotion:** social campaigns with scandal risk, image-gated brand deals, paid stage
  performances and weekly hype decay.
- **Schedule:** 8-week calendar, one major event + one rehearsal per group/week, conflict
  validation, event resolution and auto-scheduling.
- **Market:** weekly genre/concept rotation with quality, revenue and award alignment bonuses.
- **Awards:** four categories, nominees one week early, ±10% winner swing, prestige rewards
  and red-carpet attendance bonus.
- **Multiplayer:** public/private worlds, invite codes, shared tick cooldown, fog of war and
  live Socket.IO updates. Realtime is in-process (intended for one app instance).
- **Persistence:** everything is stored in SQLite; saves survive restarts.
- **Idol styling:** every artist starts in plain **Studio Basics**. Unlock any of 10 original
  outfits for **7,000 Cr** (company-wide unlock), then switch any idol between owned
  looks for free. Outfits are fully persisted and server-validated.
  - Academy Plaid · Neon Circuit · Blue Valentine · Campus Crush · Noir Riot
  - Pastel Signal · Denim Daze · Tomboy Rebel · Ice Bloom
- **Presentation:** animated canvas scenes, procedural **pixel-art idol avatars** with
  detailed faces, six hairstyles, layered shading, outfit-specific textiles and
  K-pop/Y2K stage styling, procedural sound, tooltips and a five-step guide.

### Core rules

- Max group size: 24. Roster cap: 40.
- Normal starting cash: 100,000 Cr.
- Weekly upkeep = salaries + 3,500 Cr facilities.
- Bankruptcy after two consecutive weeks below 0 Cr.
- One major event + one rehearsal per group per week.
- Outfit unlock: 7,000 Cr per look, company-wide; starter outfit free.
- Award score: `quality*0.4 + fandom*0.25 + hype*0.2 + reputation*0.15 + trendBonus - sabotagePenalty`.
- Shared worlds tick once per real hour when 2+ humans are present; solo worlds advance freely.

All tunable numbers live in
[`packages/game-core/src/balance.config.ts`](packages/game-core/src/balance.config.ts).
UI economy values are read from that config.

---

## Why SQLite / no Redis

This build is intentionally zero-infrastructure:

- **SQLite via Prisma** replaces PostgreSQL. No database server to install.
- **Database-backed JWT sessions** replace Redis sessions. Logout and session expiry remain
  fully enforced.
- **In-process Socket.IO broadcasts** replace Redis pub/sub. Multiplayer works across tabs
  and players connected to the same running server.
- **In-process tick lock and rate limiter** replace Redis locks/limits.
- **SQLite aggregate counters** replace Redis analytics.
- Docker runs one `app` service, not four.

For horizontal scaling later, swap the session store, Socket.IO adapter and tick lock for a
shared service.

---

## Local development

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

- Web: http://localhost:8080
- API: http://localhost:3001 (dev only; Vite proxies to it)
- `npm start`: build + serve web and API together on http://localhost:8080.

### Useful scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Fastify 3001 + Vite 8080 concurrently |
| `npm run setup` | Generate Prisma client, sync SQLite schema, seed |
| `npm start` | Build and serve web + API on 8080 |
| `npm run serve` | Start an already-built server |
| `npm run build` | Build API bundle and web assets |
| `npm test` | Vitest game-core + Jest backend tests |
| `npm run typecheck` | Typecheck every workspace |
| `npm run db:push` | Sync SQLite schema |
| `npm run db:seed` | Idempotent demo seed |
| `npm run docker:up` | Compose build/start |

---

## Testing

```bash
npm test
npm run typecheck
npm run build
```

- **Vitest (`packages/game-core`)**: 50 tests covering talent, training, economy, groups,
  releases, promotion, scheduling, awards, AI, market trends and a
  **20-game × 104-week balance simulation**.
- **Jest (`apps/server`)**: password hashing/verification, guest naming and auth-user
  serialisation.
- Balance simulation: **20/20 competent-player runs survive two in-game years**.

---

## Architecture

```
apps/web                 React + Vite client, Socket.IO client, canvas scenes
  src/components/OutfitAvatar.tsx  Procedural 160×300 pixel-art idol renderer
apps/server              Fastify API + static web serving
  prisma/schema.prisma   SQLite schema, including CompanyOutfit unlocks
  prisma/migrations/     SQLite migration
  prisma/seed.ts         Demo + rival seed
  src/services/          Authoritative game service + AI setup
  src/session.ts         Database-backed JWT sessions
  src/analytics.ts       Anonymous SQLite counters
  src/locks.ts           In-process tick lock
  src/realtime.ts        Socket.IO world broadcasts
  src/index.ts           REST, auth, static client, WebSocket server
packages/game-core       Pure formulas, balance config, Vitest
packages/shared-types    Client/server contracts
docker-compose.yml       Single app container + SQLite volume
docker-compose.https.yml Optional Caddy TLS edge
```

### Server-authoritative design

- All mutations require a JWT backed by a SQLite session row.
- Cash, stats, chemistry, release quality/streams, schedule conflicts, market modifiers and
  award results are calculated server-side.
- Client stores hold the last server state; actions return the full new state.
- Ticks use an in-process lock and the hourly multiplayer cooldown.
- `world:<id>` rooms receive `world:tick`, `award:nominations`, `award:results`,
  `rival:event` and `market:update`.
- When built, Fastify serves the SPA and API from the same origin on port 8080.

### Security and privacy

- bcrypt password hashes; no plaintext passwords.
- JWT expiry plus database session revocation on logout.
- Global API rate limiting with stricter auth limits (in-memory, per process).
- CORS allow-list, `trustProxy`, optional HTTPS/HSTS via Caddy.
- **Privacy-respecting analytics:** anonymous daily SQLite counters only
  (`app_open`, `company_created`, `week_advanced`, `award_viewed`). No user IDs, emails,
  cookies, IPs or arbitrary payloads are stored.

### API overview

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` / `login` / `guest` | auth |
| GET | `/api/auth/me` | current user |
| GET | `/api/state` | player state, rivals, market, awards, log |
| POST | `/api/company` | found a company |
| POST | `/api/hire` / `train` | roster actions |
| POST | `/api/style` | unlock/equip an outfit |
| POST | `/api/groups` / `releases` | formation and production |
| POST | `/api/promote` / `performances` / `brand-deals` | promotion |
| GET | `/api/brand-offers?groupId=` | weekly offers |
| POST/DELETE | `/api/schedule` / `/api/schedule/:id` | bookings |
| POST | `/api/schedule/auto` | auto-scheduler |
| POST | `/api/advance` | shared weekly tick |
| GET | `/api/worlds/public` | public lobby |
| POST | `/api/worlds/create` / `join` | lobby |
| PATCH | `/api/worlds/settings` | world owner fog toggle |
| POST | `/api/analytics/event` | anonymous counters |
| POST | `/api/game/restart` (alias `/api/reset`) | restart player's label |

---

## Version history

Every milestone is a playable browser build and a git tag:

`v0.1` Shell & Numbers · `v0.2` Group & Release · `v0.3` Promotion Channels ·
`v0.4` Schedule Manager · `v0.5` Awards Season · `v0.6` Persistence & Rival AI ·
`v0.7` Multiplayer Worlds · `v0.8` Market Trends & Balance ·
`v0.9` Polish & 2D Presentation · `v1.0` Public Web Build ·
`v1.0.1` SQLite Local Build · **`v1.2` Pixel Idols**

See [CHANGELOG.md](./CHANGELOG.md).
