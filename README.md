# Label Tycoon

A browser-based entertainment-company management game. Build a label, sign talent,
train artists and — as the version roadmap unlocks — form groups, release music,
promote, perform and win awards.

**Current release: v0.7 — “Multiplayer Worlds”**

## What works in v0.7

- React + TypeScript + Vite company creation flow
  - name, emblem preset, focus, genre, archetype, difficulty
  - starting cash: Easy 150,000 Cr · Normal 100,000 Cr · Hard 75,000 Cr
- In-memory Fastify server (single shared demo save; restarting the server resets it)
- Deterministic talent generation in `packages/game-core`
- Hire artists (signing bonus + weekly salary), train one program per artist per week
- Form groups of 2–24 ungrouped artists
  - chemistry from charisma, stat balance, traits and archetype
  - group image, hype and fandom, plus member availability
- Compose singles (1 week, 5,000–15,000 Cr) and albums (2 weeks, 20,000–60,000 Cr)
  - producer tier and budget feed a server-side quality roll
  - scheduled release resolves on the next weekly tick
  - streams and revenue scale with quality, fandom, hype and release type
- Dedicated **Promotion** tab with three channels:
  - **Social media:** 200–2,000 Cr campaigns, two per group per week, scandal RNG that
    penalises reputation and morale
  - **Brand deals:** three deterministic weekly offers, image-fit gate, upfront cash,
    audience gains, active/completed deal history
  - **Performances:** club/theater/arena shows with live-skill ticket revenue, stamina cost
    and immediate fandom/hype/reputation rewards
- Weekly hype decay (8%) so campaigns spike and then fade
- Dedicated **Schedule** tab:
  - 8-week booking horizon with one major event + one rehearsal slot per group per week
  - festivals, charity events, fan meetings, brand promos and rehearsals
  - server-authoritative conflict validation: double-booking, stamina, chemistry and cash
  - costs and rewards resolve on the weekly tick; missed events are logged
  - rehearsal bonus applies to the same week’s major event
  - auto-scheduler fills empty weeks with low-risk fan meetings
- Dedicated **Awards** tab and annual Starlight Awards:
  - ceremony every 12 weeks; nominees announced one week before
  - four categories: Group of the Year, Best Single, Best Album, Fan Favorite
  - documented score formula: quality 40%, fandom 25%, hype 20%, reputation 15%
  - ±10% RNG winner swing, server-authoritative results
  - winner/nominee cash and prestige rewards; red-carpet attendance boosts winners by 25%
  - trophy cabinet with full ceremony history
- PostgreSQL persistence through Prisma:
  - normalized User, World, Company, Member, Group, Release, ScheduleEvent, BrandDeal,
    AwardShow, MarketTrend and EventLog tables
  - all game actions now survive logout, reload and server restart
- Email/password authentication with JWT and guest mode
- Three seeded rival AI labels per new world
  - weekly income, promotion, release cadence and award eligibility
  - rivals appear in awards nominations/results and the label standings panel
- Multiplayer worlds:
  - create public/private worlds for 2–8 companies, each with 1–3 AI rivals
  - join by six-character invite code or from the public lobby
  - world settings: fog of war, visibility, invite code
  - shared weekly tick with a one-hour cooldown once 2+ humans are present;
    single-player worlds advance freely
- Redis-backed sessions and pub/sub:
  - JWT sessions are persisted/revoked in Redis
  - Socket.IO + Redis adapter broadcasts tick, nominations, results and rival events
  - fog of war masks rival event details in both the Event Log and live broadcasts
- Lobby, World panel, invite copying and live-update notifications in the UI
- Advancing the week resolves the player and all rivals, then runs shared awards
- Event Log showing the last 20 resolved world events
- All economy numbers live in `packages/game-core/src/balance.config.ts`
- Vitest tests for game-core, Jest tests for backend auth helpers

## Run v0.7 locally

Requirements: Node.js 20+, npm 10+, PostgreSQL 14+ and Redis 5+.

```bash
# 1. Configure
cp .env.example .env

# 2. Create the database (example; adjust DATABASE_URL in .env)
createdb labeltycoon

# 3. Install and initialise
npm install
npm run db:generate
npm run db:push
npm run db:seed

# 4. Ensure Redis is running (redis-server, Docker, etc.)

# 5. Run
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001
- Demo login: `demo@labeltycoon.dev` / `demo1234`
- Demo world invite code: `DEMO24`

The Vite dev server proxies `/api` and `/socket.io` to the Fastify server. Guest saves
persist in PostgreSQL; Redis stores sessions and distributes realtime events.

## Verify

```bash
npm test
npm run typecheck
npm run build
```

## Monorepo

```
apps/web             React + Vite client, Socket.IO client
apps/server          Fastify API, JWT auth, Prisma/PostgreSQL, Redis, Socket.IO
packages/game-core   Pure game formulas + balance config + Vitest tests
packages/shared-types  Serialisable client/server contracts
```

## Playtest checklist (v0.7)

1. Log in (or continue as guest) and land in the world lobby.
2. Create a public world, then found a company.
3. Copy the invite code from the World panel.
4. Open a second browser profile/tab, join with the code, and found a second company.
5. Advance once from one player; the other player should see the world tick live.
6. Try advancing again within the hour and confirm the shared cooldown message.
7. Toggle fog of war as the owner and confirm rival event details hide/reveal.
8. Reach an award window and confirm nominations/results broadcast to both tabs.

## Roadmap

| Version | Theme |
| --- | --- |
| v0.1 | Shell & Numbers |
| v0.2 | Group & Release |
| v0.3 | Promotion Channels |
| v0.4 | Schedule Manager |
| v0.5 | Awards Season |
| v0.6 | Persistence & Rival AI |
| v0.7 | Multiplayer Worlds |
| v0.8 | Market Trends & Balance |
| v0.9 | Polish & 2D Presentation |
| v1.0 | Public Web Build |

See [CHANGELOG.md](./CHANGELOG.md) for release notes.
