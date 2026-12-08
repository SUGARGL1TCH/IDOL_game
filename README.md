# Label Tycoon

A browser-based entertainment-company management game. Build a label, sign talent,
train artists and — as the version roadmap unlocks — form groups, release music,
promote, perform and win awards.

**Current release: v0.2 — “Group & Release”**

## What works in v0.2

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
- Advance the week: releases resolve, salaries + facilities are deducted, stamina/morale update,
  bankruptcy is declared after two consecutive negative weeks
- Event Log showing the last 20 resolved events
- All economy numbers live in `packages/game-core/src/balance.config.ts`
- Vitest tests for game-core, Jest tests for the server

## Run v0.2 locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001

The Vite dev server proxies `/api` to the Fastify server.

## Verify

```bash
npm test
npm run typecheck
npm run build
```

## Monorepo

```
apps/web             React + Vite client
apps/server          Fastify API (in-memory until v0.6)
packages/game-core   Pure game formulas + balance config + Vitest tests
packages/shared-types  Serialisable client/server contracts
```

## Playtest checklist (v0.2)

1. Create a Normal company with 100,000 Cr.
2. Hire at least 4 artists.
3. Form a group and inspect its chemistry, hype and fandom.
4. Compose a single and confirm it appears under Releases as scheduled.
5. Advance one week and confirm the track releases with streams and revenue.
6. Confirm cash changes by release revenue minus weekly upkeep.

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
