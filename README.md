# Label Tycoon

A browser-based entertainment-company management game. Build a label, sign talent,
train artists and — as the version roadmap unlocks — form groups, release music,
promote, perform and win awards.

**Current release: v0.3 — “Promotion Channels”**

## What works in v0.3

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
- Advance the week: releases resolve, active brand deals progress, salaries + facilities are
  deducted, stamina/morale update, bankruptcy after two consecutive negative weeks
- Event Log showing the last 20 resolved events
- All economy numbers live in `packages/game-core/src/balance.config.ts`
- Vitest tests for game-core, Jest tests for the server

## Run v0.3 locally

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

## Playtest checklist (v0.3)

1. Create a Normal company, hire at least 4 artists and form a group.
2. Open the **Promotion** tab.
3. Run a social campaign and watch hype/fandom rise (or a scandal hit).
4. Accept a brand deal with sufficient image fit and confirm upfront cash.
5. Book a performance and inspect the stamina drop and ticket revenue.
6. Advance a week and confirm hype decays, while the brand deal remains active.
7. Compose and release a single, then promote it to see the full push-and-decay cycle.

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
