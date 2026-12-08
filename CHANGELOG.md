# Changelog

All notable changes to Label Tycoon are documented here. Each playable release is tagged.

## [v0.2] — 2026-12-08 — “Group & Release”

### Added
- Group formation API (`POST /api/groups`) with server-side validation:
  2–24 unique members, no double-booking, uppercase/lowercase duplicate-name protection.
- Chemistry formula driven by charisma, stat balance, traits, archetype and group size.
  Group image, initial hype and fandom are also computed by pure game-core functions.
- Release production API (`POST /api/releases`):
  - singles and albums with configured budget ranges and production lead times
  - producer tiers with skill and fee
  - server-authoritative quality roll from producer skill, lineup vocal fit, budget,
    chemistry and RNG
- Weekly release resolution: streams, revenue, fandom/hype growth, reputation and morale.
- React Groups panel, lineup builder modal, Studio composer modal and discography list.
- Vitest suites for group formation and production economics; Jest store test for the
  full form-group → compose → release tick loop.

### Changed
- Shared contracts now include `ReleaseView`, release types, statuses and input payloads.
- Balance config expands with group, producer, release, stream and concept tuning.
- The in-memory state now tracks groups and releases alongside members.

## [v0.1] — 2026-12-08 — “Shell & Numbers”

### Added
- npm-workspaces monorepo: `apps/web`, `apps/server`, `packages/game-core`, `packages/shared-types`.
- Shared balance configuration (`balance.config.ts`) and shared TypeScript contracts.
- Deterministic PRNG, talent-pool generator, signing-bonus and salary formulas.
- Training formulas with focus discounts, archetype cost multipliers, difficulty modifiers,
  diminishing returns, stamina and morale effects.
- Weekly economy: facility costs, salaries, stamina recovery, morale/loyalty changes and
  two-week bankruptcy rule.
- Fastify in-memory API: company creation, hiring, training, weekly advance, state and reset.
- React/Vite company creation and dashboard with roster, training modal, metrics and Event Log.
- Vitest coverage for member/economy formulas and Jest coverage for the in-memory store.
- README with local run instructions and v0.1 playtest checklist.

### Notes
- v0.1 intentionally uses a single in-memory save; PostgreSQL persistence arrives in v0.6.
- Groups, releases, promotion, scheduling and awards are visible as upcoming roadmap items only.
