# Changelog

All notable changes to Label Tycoon are documented here. Each playable release is tagged.

## [v1.2] — 2026-12-11 — “Pixel Idols”

### Changed
- Rebuilt every idol avatar from chibi vector sprites into tall **160×300 pixel-art idols**
  with fashion-illustration proportions, long legs, shaped calves and defined waists.
- New face renderer: large doe eyes with layered irises and wet highlights, straight brows,
  glass-skin shading, soft blush, cupid's-bow lips and individual facial variation per idol.
- Six procedural hairstyles (long straight, long wavy, high ponytail, double buns,
  half-up bun and bob) with multi-tone shine, strand texture, bangs and face-framing locks.
- Outfit-specific tailoring and textiles: satin sheen, corset boning, pleated and plaid
  skirts, denim stitching, fishnets, ribbed knits, military trim, platform boots and more.
- **Blue Valentine** recreated as a periwinkle slip dress with a white satin bandeau,
  corset bodice, pleated mini skirt, silver knee boots, choker and jewelry.
- Larger wardrobe previews (198×371) and higher-resolution roster thumbnails.
- Version stamps move to v1.2.

## [v1.1] — 2026-12-09 — “Idol Styling”

### Added
- Wardrobe / Style Lounge for every idol.
- Ten original SVG chibi outfits rendered without external image assets:
  Studio Basics (free), Academy Plaid, Neon Circuit, Blue Valentine, Campus Crush,
  Noir Riot, Pastel Signal, Denim Daze, Tomboy Rebel and Ice Bloom.
- Company-wide outfit unlocks for **7,000 Cr**, then free outfit switching across idols.
- `POST /api/style` with server-side validation, cash deduction, unlock persistence and logs.
- `Member.outfitId` and `CompanyOutfit` persistence with a dedicated SQLite migration.
- Styled mini-avatars on roster cards and full-size previews in the wardrobe.
- Outfit chips, unlock status, owned/equipped states and insufficient-cash feedback.
- Core catalog helpers and tests (`outfitPrice`, `isOutfitId`, starter ownership).
- SQLite migration verified against the existing database.

### Changed
- Outfit prices and catalog live in `balance.config.ts`; no economy values in UI.
- Version stamps move to v1.1.

## [v1.0.1] — 2026-12-09 — “SQLite Local Build”

### Changed
- Replaced PostgreSQL with **SQLite via Prisma**; no database server required.
- Removed Redis entirely:
  - JWT sessions are stored and revoked in SQLite.
  - Socket.IO uses the built-in in-memory adapter.
  - World tick locking and API rate limiting are in-process.
  - Privacy analytics use anonymous SQLite aggregate counters.
- Simplified Docker Compose to one `app` container with a SQLite volume.
- Fastify now serves the built frontend and API together on port **8080**.
- Development server now runs Vite on **8080** (proxying API to 3001), so
  `npm run dev` always opens the expected URL.
- `npm start` builds and serves the full app on 8080.
- SQLite-safe JSON encoding for member traits, group sub-units and award categories.
- New SQLite migration generated and verified from an empty database.
- README and environment examples rewritten for zero-infrastructure local play.
- Docker/HTTPS edge now proxies directly to `app:8080`.

## [v1.0] — 2026-12-08 — “Public Web Build”

### Added
- Production Docker Compose stack:
  - `web` (multi-stage Vite build + nginx)
  - `server` (multi-stage Fastify/Prisma image; migrate → seed → start)
  - PostgreSQL 16 and Redis 7 with named volumes and health checks
  - `docker compose up --build` serves the full browser game on port 8080
- Optional Caddy HTTPS overlay (`docker-compose.https.yml` + `Caddyfile`):
  automatic Let's Encrypt certificates for a real domain, local CA for localhost,
  HSTS and security headers.
- Prisma production migration (`202612080001_init`) validated against a fresh database
  and the seed.
- API rate limiting (`@fastify/rate-limit`):
  - global 300 requests/min/IP
  - stricter register/login/guest limits
- Privacy-respecting first-party analytics:
  - anonymous daily Redis counters only (`app_open`, `company_created`,
    `week_advanced`, `award_viewed`)
  - no user identifiers, cookies, IPs or arbitrary payload stored
  - 90-day expiry
- nginx reverse proxy for `/api` and WebSocket `/socket.io`, SPA fallback, gzip,
  cache headers and security headers.
- Final README with one-command Docker run, HTTPS deployment, local development,
  architecture, API overview, testing and privacy/security notes.
- All workspace package versions aligned to 1.0.0.

### Changed
- Production-ready migration workflow replaces `db push` for Docker startup.
- CORS allow-list is updated by the HTTPS overlay to match the public domain.
- Final version stamps move to v1.0.

## [v0.9] — 2026-12-08 — “Polish & 2D Presentation”

### Added
- Plain-canvas animated scenes (no external sprites):
  - office desk with skyline, monitor equalizer and bobbing characters
  - training room with mirror, barre and choreography
  - stage with moving spotlights, curtains, singer, speakers and crowd
  - red carpet with photographers, flashes, trophy and award backdrop
  - schedule board with pinned weekly notes
- Scene transitions tied to section tabs and the training modal.
- Procedural Web Audio sound system:
  - UI click, error cue and multi-note award stinger
  - royalty-free (generated at runtime) and persisted mute toggle
- Five-step first-week tutorial with direct action buttons, completion dots,
  skip/finish and persistent dismissal; reopenable from the Guide button.
- Custom tooltips for chemistry, hype, fandom and related mechanics.
- Responsive topbar restructuring for smaller desktops.

### Changed
- Version stamps move to v0.9.
- Tutorial and scene layers respect modal stacking so onboarding never blocks dialogs.

## [v0.8] — 2026-12-08 — “Market Trends & Balance”

### Added
- Weekly deterministic market rotation (`generateMarketTrend`) with dominant genre,
  dominant concept and a ×0.88–×1.22 market modifier.
- Market alignment formulas:
  - +4 quality for matching genre, +2 for matching concept
  - +18% / +10% release revenue bonuses, scaled by the weekly modifier
  - +6 / +3 award trend bonuses in the award score
- Persisted `MarketTrend` rows and 8-week history; analytics fallback creates missing weeks.
- Market ticker on the dashboard, alignment preview in the Studio composer and trend
  weight badge in Awards.
- AI and player releases both respect market quality/revenue alignment.
- Market changes broadcast over WebSockets and logged to the Event Log.
- 20-game × 104-week balance simulation and tuning:
  - effective fandom/hype caps in the stream formula to avoid runaway inflation
  - verification that all 20 seeded competent-player runs survive two in-game years
- `BALANCE.worlds` configuration for world-size limits.

### Changed
- Release revenue formula now uses capped audience contribution and market multipliers.
- Awards trend bonus accounts for both genre and concept alignment.
- Starting cash remains 100,000 Cr on Normal as required by the core rules.
- Version stamps move to v0.8.

## [v0.7] — 2026-12-08 — “Multiplayer Worlds”

### Added
- World lobby:
  - create public/private worlds for 2–8 companies with configurable fog of war
  - join by invite code or public lobby listing
  - world capacity checks and per-world memberships
  - world creation includes 1–3 rival AI labels depending on capacity
- World panel with invite code copy, player/company counts, fog status and owner toggle.
- Shared weekly tick:
  - any player can advance the world once per real-time hour when 2+ humans are present
  - single-player worlds bypass the cooldown
  - Redis tick lock prevents concurrent advances
- Redis JWT sessions:
  - login/register/guest create a session keyed by JWT `jti`
  - logout revokes the session immediately
  - auth middleware validates both JWT and Redis session
- Socket.IO realtime layer:
  - authenticated WebSocket connections joined to `world:<id>` rooms
  - Redis pub/sub adapter for horizontal scaling
  - broadcasts `world:tick`, `award:nominations`, `award:results`, `rival:event`
  - fog-of-war masking for rival major events
- Client socket integration with live state refresh and notification toasts.
- Shared tick cooldown errors with next-tick details.
- Seed world is public and fog-off for easy demoing.

### Changed
- `GameStateView` now includes world metadata and is used for lobby/company-creation routing.
- Auth tokens now include a Redis-backed session id.
- Version stamps move to v0.7.

## [v0.6] — 2026-12-08 — “Persistence & Rival AI”

### Added
- Prisma ORM + PostgreSQL persistence with a normalized schema:
  users, worlds, memberships, companies, members, groups, releases, schedule events,
  brand deals, award shows, market trends, action usage and event logs.
- Email/password auth using bcrypt + JWT, plus one-click guest accounts.
- Persistent client sessions (localStorage JWT) with sign-in, sign-up, guest and logout.
- Three rival AI labels created for each new world and in the seed:
  Velvet Riot, Static Bloom and Midnight Arc.
- Pure rival AI policy in `game-core`:
  weekly income, promotion, hype decay, release cadence and quality rolls.
- World-wide tick now resolves player events, rival actions, awards and persistence together.
- Rival labels are eligible for award nominations and wins.
- Label standings panel and cloud-save / user indicators in the UI.
- Seed script with demo login, demo company, released single, scheduled events and rivals.
- Prisma db scripts (`db:generate`, `db:push`, `db:seed`) and demo credentials in README.
- Jest auth helper tests; Vitest rival AI tests.

### Changed
- Replaced the single in-memory game store with an authoritative PostgreSQL-backed service.
- All routes except registration/login/guest now require `Authorization: Bearer <JWT>`.
- The client sends the bearer token and restores the session on reload.
- Version stamps move to v0.6.

## [v0.5] — 2026-12-08 — “Awards Season”

### Added
- Annual Starlight Awards every 12 weeks with four categories:
  Group of the Year, Best Single, Best Album and Fan Favorite.
- Nominee announcements one week before the ceremony, written to the Event Log.
- Pure award engine:
  - documented weighted score (quality 40%, fandom 25%, hype 20%, reputation 15%)
  - top-five nominee generation across groups and releases
  - deterministic winner selection with a ±10% RNG swing
  - winner and nominee rewards for cash, hype, fandom, reputation and morale
  - red-carpet attendance multiplier for winning groups
- Awards tab with season countdown, nominee category cards, scores, attendance booking,
  formula explainer and trophy-cabinet history.
- Award attendance uses the existing `AWARDS` schedule-event type (prep cost, stamina,
  chemistry requirement) and feeds the reward multiplier.
- Vitest award suite and Jest end-to-end ceremony test.

### Changed
- Server game state now includes award shows.
- Version stamps move to v0.5; navigation adds Awards.
- Booking UI now exposes award attendance indirectly through the Awards tab.

## [v0.4] — 2026-12-08 — “Schedule Manager”

### Added
- Schedule tab with an 8-week calendar grid showing major-event and rehearsal slots.
- Booking APIs:
  - `POST /api/schedule` for festivals, charity events, fan meetings, brand promos,
    rehearsals and (reserved for v0.5) award attendance
  - `DELETE /api/schedule/:id` to cancel booked events
  - `POST /api/schedule/auto` for low-risk fan-meeting auto-scheduling
- Pure schedule formulas:
  - booking validation for future-week limits, cash, chemistry, stamina and conflicts
  - one major + one rehearsal per group per week
  - reward quotes scaled by group chemistry/hype/fandom
  - event resolution with RNG rewards, audience/prestige gains, missed-event penalties
  - same-week rehearsal bonus for the major event
- Weekly tick now resolves schedule events before releases and brand deals.
- Scheduled events, statuses and costs are part of `CompanyView`.
- Schedule resolution history panel and expanded Event Log categories.
- Vitest schedule suite and Jest booking/auto-schedule/resolution tests.

### Changed
- Version stamps move to v0.4; navigation now has Overview, Promotion and Schedule.
- Award attendance is available to the backend but hidden from the booking UI until v0.5.

## [v0.3] — 2026-12-08 — “Promotion Channels”

### Added
- Dedicated Promotion tab with social, brand and live-performance sub-panels.
- Social media campaigns (`POST /api/promote`):
  - configurable 200–2,000 Cr spend, two campaigns per group per week
  - hype/fandom gains, chemistry-adjusted scandal chance, reputation and morale penalties
- Brand deals:
  - deterministic weekly offer generation (`GET /api/brand-offers?groupId=`)
  - image-fit acceptance gate, upfront payout, 2–6 week active deals
  - audience/reputation gains and deal-history tracking
- Stage performances (`POST /api/performances`):
  - intimate/theater/arena venues with configured costs, stamina and ticket revenue
  - live-skill-driven revenue, fandom/hype/reputation growth, one show per group per week
- Weekly group hype decay and active-deal progress.
- Vitest suites for social, brand and performance formulas; Jest coverage for the full
  promotion action set.

### Changed
- `CompanyView` now includes `brandDeals`.
- Promotion tab introduces the first in-app section navigation.
- Web and server version stamps move to v0.3.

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
