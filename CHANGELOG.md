# Changelog

All notable changes to this project will be documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — reactions, moderator UI, audit fixes (PR #5)

- **Reactions on pins.** Five allowlisted kinds (`heart`/`fire`/`eyes`/`star`/`laugh`). `POST /api/pins/:id/react` toggles the user's reaction in a single transaction (insert + on-conflict delete) and returns the new total, so realtime broadcasts are stable snapshots rather than +1/-1 deltas. Web client adds a reaction strip to the pin popup; live counts arrive via the new `pin:reaction` Socket.IO event.
- **Report-from-popup.** A small `report` action sits next to `delete` in every pin popup. The reason is captured via a native prompt and submitted through the existing `/api/pins/:id/report` endpoint (added in PR #4 but had no UI surface).
- **Moderator UI** at `/moderation`. Loads the existing `GET /api/moderation/queue`, lists open reports with the latest reason, the author handle, and a relative timestamp; one-click `Hide` / `Restore` per item. Renders an explicit 403 surface for non-moderator visitors. Same Tactile-Pixel material language as the rest of the app — paper rows on the page background, mono HUD eyebrows, accent-only on report counts and primary actions.

### Fixed — strict-mode audit pass

- **`POST /api/pins` rejected anonymous users.** The handler passed the captcha-bearing body straight to `CreatePinInputSchema.safeParse(...)`, which is `.strict()` and would have failed on the unknown `captcha` key. Now we destructure the captcha out before validation so anonymous pin creation actually works end-to-end.
- **Pin-service test under `noUncheckedIndexedAccess`.** `spy.mock.calls[0]![0]` was over-asserting; replaced with an explicit `expect(call).toBeDefined()` + optional chain.
- **Pino logger config typing.** Annotated `loggerConfig` as `LoggerOptions` so Fastify's `FastifyServerOptions.logger` accepts the union of dev (transport) and prod (redact) shapes without the type narrowing pulling in only one branch.

## [0.3.0-finish-it]

### Added — finishing pass (PR #4)

- **PoW captcha** for anonymous pin creation. `GET /api/captcha/challenge` issues a single-use challenge; the client iterates SHA-256 nonces until the digest starts with N hex zeros (difficulty 4 by default ≈ <100ms on a phone). Server verifies in O(1) and the challenge is consumed atomically. Friction without third-party trackers, no telemetry.
- **Spam guard** — per-user sliding-window heuristics: 12 pins / 60s triggers a 5-minute cooldown; 5 pins inside a 100m radius / 1h triggers the same cooldown. `POST /api/pins` returns 429 with `Retry-After` and the cooldown reason. Authenticated (non-anon) users are still rate-limited by the global `@fastify/rate-limit` ceiling but skip captcha.
- **Moderation queue** — new `Report` flow plus moderator-only endpoints. Schema gains `User.role` (`user`/`moderator`/`admin`) and `Pin.hiddenAt`. Public reads (`GET /api/pins`, `findById`) filter `hiddenAt IS NULL` so hidden pins disappear instantly without losing data. Endpoints: `POST /api/pins/:id/report`, `GET /api/moderation/queue` (aggregates open reports), `POST /api/moderation/pins/:id/{hide,restore}`.
- **Account upgrade** — `POST /api/auth/upgrade` and `POST /api/auth/login` now persist via `UserRepository`. Argon2id hashing with sensible defaults; constant-time-ish login that always runs a verify (even on missing email) to avoid email-enumeration timing leaks. Web: `UpgradeAccountDialog` lifted into the topbar — anonymous sessions show "Claim account", upgraded sessions show the handle.
- **Auth `me`** now reads the real user from the DB instead of stubbing the handle.
- **Sentry + OpenTelemetry** wired with **dynamic imports**, gated on `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT`. No-op (and zero added bundle weight) when the env vars are absent. Sentry integration scrubs IPs and cookies before send.
- **Playwright E2E suite** with two specs (homepage smoke and map-page rendering with mocked API). New CI job runs after the verify job.
- **Tests**: `pow.test.ts` (issues + verifies + single-use + malformed-input), `spam-guard.test.ts` (burst, geo, per-user isolation).

### Changed

## [0.2.0-complete-app]

### Added

- Prisma plugin + init migration with PostGIS GIST on `Pin.geom`.
- Pin/Chat/Room repositories and services.
- Pins API (`POST/GET/PATCH/DELETE`), Socket.IO realtime, chat history, rooms, Giphy/oEmbed proxies.
- Web: full `/map` with click-to-drop, marker reconciliation, PinForm modal, ChatPanel, `/r/:slug` rooms with share-link copy, Modal/TextField/TextArea/Toast primitives.
- Hardening: strict CSP, HSTS in prod, COOP+CORP, Referrer-Policy, per-route rate limits, rate-limit keyed by user when authenticated.
- Centralized error mapper (Zod → 400, 4xx pass-through, 5xx redacted, every response carries `requestId`), AuditLog helper.
- Deploy configs (`apps/api/fly.toml`, `apps/web/vercel.json`, `.github/workflows/deploy.yml`).
- Tests: shared/chat schema, api/sanitize, api/oembed parser, api/pin service.

## [0.1.1-live-preview]

### Added

- Live preview map on the homepage. Read-only Leaflet, lazy-loaded via `IntersectionObserver`. CartoDB Voyager tiles, no API key.
- Typed API client (`apps/web/src/lib/api.ts`); responses Zod-validated at the boundary.
- Client-side sanitizer (`apps/web/src/lib/sanitize.ts`); pixel-art pin icons; paper popups.

### Changed

- Removed `react-leaflet` dependency in favor of direct Leaflet usage.

## [0.1.0-foundation]

### Added

- pnpm monorepo, Turbo, ESLint flat config, Prettier, Husky pre-commit.
- `packages/shared` Zod schemas (pins, chat, auth, constants).
- `apps/api` Fastify 5 + TS skeleton, env validation, helmet/CORS/rate-limit, JWT cookie auth, anonymous-first identity, Prisma schema with PostGIS, multi-stage Dockerfile.
- `apps/web` Vite + React 18 + TS skeleton, design token system (Tactile Pixel), self-hosted fonts, Button/Card primitives, TopBar/StatusBar, pixel-art Logo, homepage with rotating canvas PixelGlobe.
- Local dev infra (Docker Compose with PostGIS + Redis), CI workflow, README.
