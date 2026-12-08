# Label Tycoon

**v1.0 — Public Web Build**

A browser-playable, multiplayer-ready entertainment-company management game. Found a label,
sign and train artists, form groups, release music, promote, perform, plan an eight-week
calendar, survive market swings and chase the Starlight Awards.

- Frontend: React 19 + TypeScript + Vite + Zustand + animated Canvas scenes
- Backend: Fastify + TypeScript + Socket.IO
- Data: PostgreSQL + Prisma ORM, Redis sessions/pub-sub
- Auth: email/password JWT + guest mode
- Deploy: Docker Compose (web, API, PostgreSQL, Redis) with optional Caddy HTTPS edge

---

## Quick start — one command

Requirements: Docker Desktop / Docker Engine with Compose v2.

```bash
docker compose up --build
```

Then open **http://localhost:8080**.

- Demo login: `demo@labeltycoon.dev` / `demo1234`
- Demo world invite code: `DEMO24`
- API health: http://localhost:3001/api/health

The API container applies Prisma migrations, idempotently seeds a demo company + three
rival AI labels, then starts. PostgreSQL and Redis data live in named Docker volumes, so
state survives restarts and `docker compose down` (use `docker compose down -v` to erase).

### HTTPS

Caddy provides an automatic-HTTPS edge. For a public domain:

```bash
DOMAIN=labels.example.com \
JWT_SECRET='a-long-random-production-secret' \
docker compose -f docker-compose.yml -f docker-compose.https.yml up --build -d
```

Caddy obtains and renews the certificate automatically. For localhost it uses Caddy's
local CA. The plain HTTP build remains available on port 8080.

---

## Demo account and seed

`npm run db:seed` (also run automatically by Docker) creates:

- demo user `demo@labeltycoon.dev` / `demo1234`
- public demo world **Starlight Circuit** (`DEMO24`)
- **Aurora Sound**, a demo company with 5 artists, a formed group, a released single,
  festival/rehearsal bookings and market history
- three rival AI companies: **Velvet Riot**, **Static Bloom**, **Midnight Arc**

The seed is idempotent and safe to run repeatedly.

---

## Full game loop

**Hire → Train → Form Group → Compose → Release → Promote → Perform → Schedule → Compete at Awards → Reinvest**

- **Company creation:** name, emblem, focus, preferred genre, group archetype, difficulty.
  Starting cash: Easy 150,000 Cr · Normal 100,000 Cr · Hard 75,000 Cr.
- **Roster:** deterministic weekly talent pools, signing bonuses, weekly salaries, traits,
  stamina, morale and loyalty. One training program per artist per week.
- **Groups:** 2–24 members, chemistry from charisma/stat balance/traits/archetype, image,
  hype and fandom.
- **Studio:** singles (1 week) and albums (2 weeks), producer tiers, budgets, concept and
  server-authoritative quality rolls.
- **Promotion:** social campaigns with scandal risk, image-gated brand deals, paid stage
  performances with live-skill ticket revenue, weekly hype decay.
- **Schedule:** 8-week calendar, one major event + one rehearsal per group/week, festivals,
  charity, fan meetings, brand promos and awards attendance. Server validates cash, stamina,
  chemistry and conflicts. Auto-scheduler fills fan meetings.
- **Market:** weekly genre/concept rotation with quality, revenue and award alignment bonuses.
- **Awards:** four categories, nominee announcements one week early, ±10% RNG winner swing,
  prestige/cash rewards and red-carpet attendance bonus.
- **Multiplayer:** public/private worlds for 2–8 companies, invite codes, shared tick,
  Redis-backed sessions and live Socket.IO events. Fog of war hides rival details.
- **Rival AI:** weekly income, promotion, releases and awards participation.
- **Persistence:** every action is server-authoritative and survives logout/redeploy.
- **Presentation:** animated office/training/stage/board/red-carpet canvases, procedural
  sound, tooltips and a five-step first-week guide.

### Core balance rules

- Max group size: 24. Roster cap: 40.
- Normal starting cash: 100,000 Cr.
- Weekly upkeep = salaries + 3,500 Cr facilities.
- Bankruptcy after 2 consecutive weeks below 0 Cr.
- One major event + one rehearsal per group per week.
- Award score: `quality*0.4 + fandom*0.25 + hype*0.2 + reputation*0.15 + trendBonus - sabotagePenalty`.
- Shared worlds tick once per real-clock hour when 2+ humans are present; solo worlds advance freely.

All numbers live in [`packages/game-core/src/balance.config.ts`](packages/game-core/src/balance.config.ts).
UI game values are read from that config; there are no duplicated economy numbers in components.

---

## Local development (without Docker)

Requirements: Node.js 20+, npm 10+, PostgreSQL 14+ and Redis 5+.

```bash
cp .env.example .env

createdb labeltycoon
# edit DATABASE_URL in .env if needed

npm install
npm run db:generate
npm run db:push        # or: npx prisma migrate deploy --schema apps/server/prisma/schema.prisma
npm run db:seed

npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001
- Vite proxies `/api` and `/socket.io` to Fastify.

### Useful root scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Fastify + Vite concurrently |
| `npm run build` | Build API bundle and production web assets |
| `npm test` | Vitest game-core + Jest backend tests |
| `npm run typecheck` | Typecheck every workspace |
| `npm run db:generate` | Prisma client generation |
| `npm run db:push` | Sync schema to the database |
| `npm run db:seed` | Idempotent demo seed |
| `npm run docker:up` | `docker compose up --build` |
| `npm run docker:https` | Compose + Caddy HTTPS edge |

---

## Testing

```bash
npm test
```

- **Vitest (`packages/game-core`)**: 50 tests covering talent, training, economy, groups,
  releases, promotion, schedule validation/resolution, awards, AI, market trends and a
  **20-game × 104-week balance simulation**.
- **Jest (`apps/server`)**: password hashing/verification, guest naming and auth-user
  serialisation.
- Balance simulation result: **20/20 competent-player runs survive two in-game years**.

```bash
npm run typecheck
npm run build
```

---

## Architecture

```
apps/web                 React + Vite client
  src/components/        Canvas scenes, UI components
  src/store.ts           Zustand game/auth store
  src/socket.ts          Socket.IO client
  src/sound.ts           Procedural Web Audio
apps/server              Fastify API
  prisma/schema.prisma   PostgreSQL schema
  prisma/migrations/     Production migration
  prisma/seed.ts         Demo + rival seed
  src/services/          Authoritative game service + AI setup
  src/auth.ts            bcrypt/JWT/Redis session guard
  src/redis.ts           Session, tick lock, analytics, pub/sub
  src/realtime.ts        Socket.IO world broadcasts
  Dockerfile             API image
packages/game-core       Pure formulas, balance config, Vitest
packages/shared-types    Client/server contracts
docker-compose.yml       Web + API + PostgreSQL + Redis
docker-compose.https.yml Optional Caddy TLS edge
```

### Server-authoritative design

- All mutations are Fastify routes requiring a JWT backed by a Redis session.
- Cash, stats, group chemistry, release quality/streams, schedule conflicts, market
  modifiers and award results are calculated server-side.
- Client stores hold only the last server state; actions return full new state.
- Shared world ticks use a Redis `SET NX` lock and an hourly cooldown for multi-human worlds.
- `world:<id>` rooms receive `world:tick`, `award:nominations`, `award:results`,
  `rival:event` and `market:update`.

### Security and privacy

- bcrypt password hashes; no plaintext passwords stored.
- JWT expiry plus Redis session revocation on logout.
- Global API rate limit (300/min/IP) with stricter limits for login, register and guest
  creation.
- CORS allow-list, `trustProxy`, nginx security headers and optional HTTPS/HSTS.
- **Privacy-respecting analytics:** anonymous daily counters only in Redis
  (`app_open`, `company_created`, `week_advanced`, `award_viewed`). No user IDs, emails,
  cookies, IP addresses or arbitrary payloads are stored. Counters expire after 90 days.

### API overview

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` / `login` / `guest` | auth |
| GET | `/api/auth/me` | current user |
| GET | `/api/state` | full player state, rivals, market, awards, log |
| POST | `/api/company` | found a company |
| POST | `/api/hire` / `train` | roster actions |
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
`v0.9` Polish & 2D Presentation · **`v1.0` Public Web Build**

See [CHANGELOG.md](./CHANGELOG.md) for detailed release notes.
