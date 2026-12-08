# Changelog

All notable changes to Label Tycoon are documented here. Each playable release is tagged.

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
