# Label Tycoon

A browser-based entertainment-company management game. Build a label, sign talent,
train artists and — as the version roadmap unlocks — form groups, release music,
promote, perform and win awards.

**Current release: v0.1 — “Shell & Numbers”**

## What works in v0.1

- React + TypeScript + Vite company creation flow
  - name, emblem preset, focus, genre, archetype, difficulty
  - starting cash: Easy 150,000 Cr · Normal 100,000 Cr · Hard 75,000 Cr
- In-memory Fastify server (single shared demo save; restarting the server resets it)
- Deterministic talent generation in `packages/game-core`
- Hire artists (signing bonus + weekly salary), train one program per artist per week
- Advance the week: salaries + facilities are deducted, stamina/morale update,
  bankruptcy is declared after two consecutive negative weeks
- Event Log showing the last 20 resolved events
- All economy numbers live in `packages/game-core/src/balance.config.ts`
- Vitest tests for game-core, Jest tests for the server

## Run v0.1 locally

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
apps/server          Fastify API (v0.1: in-memory)
packages/game-core   Pure game formulas + balance config + Vitest tests
packages/shared-types  Serialisable client/server contracts
```

## Playtest checklist (v0.1)

1. Create a Normal company with 100,000 Cr.
2. Hire 3 artists.
3. Train each of them.
4. Advance 5 weeks.
5. Confirm cash has dropped and the Event Log shows hires, training and weekly upkeep.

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
