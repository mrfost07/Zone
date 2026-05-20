# Changelog

All notable changes to this project will be documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — full app (PR #3)

- **Database & repositories** — Prisma plugin with graceful shutdown; hand-written init migration enabling PostGIS, declaring all tables, and creating the GIST index on `Pin.geom` for sub-10ms viewport queries. `UserRepository` (anon-handle generator with retry-on-collision), `PinRepository` (raw spatial inserts via `ST_SetSRID(ST_MakePoint…)`, bbox queries via `ST_MakeEnvelope` + index-friendly `&&`, soft-delete on every write/read), `RoomRepository`, `ChatRepository`.
- **Pins API** — `POST /api/pins` (rate-limited 10/min, payload validated by shared Zod), `GET /api/pins?bbox=…&roomId=…&type=…&limit=…`, `PATCH /api/pins/:id` (note edit, owner only), `DELETE /api/pins/:id` (owner only, soft delete). `PinService` strips HTML from notes/titles and rejects non-Giphy GIF URLs (SSRF defense via host allowlist).
- **Realtime** — Socket.IO server registered after HTTP routes. Connection auth reads the same httpOnly JWT cookie as REST (no token in URLs). `room:join` (single-room subscription), broadcasts on `pin:new`/`pin:update`/`pin:delete` and `chat:new`. Chat sends rate-limited per-user via in-memory token bucket. Optional Redis adapter; graceful fallback to in-memory if Redis is absent. Presence tick every 5s.
- **Chat module** — Repo (insert + listRecent, soft-delete-aware, joined to user for handle) + service (sanitizes body, length-validated). HTTP `GET /api/chat/history?roomId=&limit=` for replay. Sends are realtime-only.
- **Rooms module** — `POST /api/rooms` (auth, slug regex-validated + lowercased + conflict-checked), `GET /api/rooms/:slug` (public read; slug is the share token).
- **Media proxy** — `GET /api/media/giphy?q=` proxies Giphy server-side (key never leaves the server, response Zod-validated, response URLs allowlist-checked against Giphy CDN hosts, 5s `AbortController` timeout, 30/min rate limit). `GET /api/media/oembed?url=` parses YouTube/Spotify URLs **locally** — no upstream call, no SSRF surface — returning `{ provider, embedId }`.
- **Hardening** — Strict CSP on the API (`default-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'none'`); HSTS in production; COOP `same-origin`, CORP `same-site`, Referrer-Policy `no-referrer`. Rate limit `keyGenerator` keys by user id when authenticated, IP otherwise. Centralized error mapper: ZodError → stable 400 shape with issues, 4xx pass-through, 5xx redacted to a generic message; every response includes a `requestId`. `AuditLog` helper for security-relevant events.
- **Web stores** — `useSession` (anonymous-first, auto-creates anon session on 401), `usePins` (Map-keyed reconciliation, `loadViewport` debounced from the canvas, realtime subscribe, optimistic create/remove), `useChat` (history load + realtime subscribe + presence + connection state), `useMapStore` (bbox + draft pin position).
- **Typed API client** — `lib/api.ts` exports `auth/pins/chat/rooms/media`, every response Zod-parsed at the boundary; `ApiError` carries status + body. Backward-compatible `listPins` re-export keeps PR #2's preview map working.
- **Socket client singleton** — `lib/socket.ts`, cookie-based auth (`withCredentials`), reconnection enabled, websocket-first transport.
- **UI primitives** — `Modal` (portal, focus trap, Esc to close, frosted-glass on dark, paper-light on light, animation respects `prefers-reduced-motion`); `TextField`/`TextArea` (HUD mono labels, accent focus ring, error state); `Toast` + `ToastViewport` (Zustand-backed, auto-dismiss, tone-bordered surface — no emoji icons).
- **Full `/map` page** — Leaflet instance owned by `MapCanvas`, marker reconciliation against pins store via id-keyed `Map`, click-to-drop interaction, debounced viewport refresh. `PinForm` modal with four tabs (Note/Song/Gif/Emoji): Giphy search via the proxy, YouTube/Spotify URL resolved via `/api/media/oembed`, plain note + emoji types. Embeds rendered in `<iframe sandbox>` with `referrerpolicy=no-referrer`; GIFs as autoplay muted `<video>`; popup HTML built from sanitized + escaped fields.
- **Chat panel** (`ChatPanel`) — Header with mono eyebrow, title, live LED + presence count; auto-scroll-to-bottom that respects user scroll position; mono timestamps and author chips; HUD-style send form with handle prefix; accent send gated on connected state.
- **Rooms route** — `/r/$slug` (`RoomPage`) resolves the slug, sets pin/chat stores to the room id, mounts `MapPage` for the experience, exposes a copy-share-link button. 404 state with a friendly explanation. `CreateRoomDialog` validates slug locally, handles 409 conflict, navigates on success.
- **Deploy configs** — `apps/api/fly.toml` (rolling strategy, `force_https`, `/health` TCP + HTTP checks, secret-only env), `apps/web/vercel.json` (SPA rewrite, HSTS + nosniff + Referrer-Policy + Permissions-Policy headers, immutable `/assets/*` cache), `.github/workflows/deploy.yml` (tag-triggered, deploys api via `flyctl-actions` and web via Vercel CLI in parallel).
- **Tests** — `packages/shared/src/chat.test.ts`, `apps/api/src/lib/sanitize.test.ts`, `apps/api/src/modules/pins/service.test.ts`, `apps/api/test/oembed-parser.test.ts`. All run without a DB or HTTP server.

### Security notes

- Sessions use httpOnly + SameSite=Strict cookies; cookies are also the only auth signal Socket.IO accepts.
- All wire shapes are validated by shared Zod schemas (`.strict()` rejects unknown keys).
- All user-supplied text is sanitized server-side before persistence and again client-side before render.
- Giphy and oEmbed proxies enforce host allowlists; the oEmbed parser never makes outbound calls.
- 5xx responses never leak stack traces; clients see a generic message + `requestId` for support.

### Known limitations / not in this PR

- Captcha and shadowban heuristics (planned moderation hardening).
- E2E Playwright suite — only unit tests in this PR.
- Sentry / OpenTelemetry — wiring scaffolded conceptually but not enabled.
- Account upgrade flow (anon → email/password) — schema and shared types support it; UI lands later.

## [0.1.0-foundation]

### Added

- **Live preview map on the homepage.** A read-only Leaflet instance, lazy-loaded via `IntersectionObserver` so the homepage's initial JS budget is unaffected. Uses CartoDB Voyager tiles (no API key) with a slight desaturation so pixel-art pins read clearly on top.
- **Typed API client** (`apps/web/src/lib/api.ts`). All responses validated by shared Zod schemas at the boundary; gracefully returns an empty list when the pins endpoint is not yet deployed.
- **Client-side sanitizer** (`apps/web/src/lib/sanitize.ts`) wrapping DOMPurify, used at every render of user-supplied text (defense in depth on top of server-side sanitization).
- **Pixel-art pin icons** (NOTE / SONG / GIF / EMOJI) as inline SVG DivIcons with crisp-edges rendering and an elliptical ground shadow per pin.
- **Paper popups** for pins, styled as the design system's paper material.

### Changed

- Removed `react-leaflet` dependency; the app uses Leaflet directly through a single typed inner component for a smaller bundle and tighter control over lifecycle.

## [0.1.0-foundation]

### Added

- **Monorepo foundation.** pnpm workspaces, Turbo task pipeline, ESLint flat config, Prettier, Husky pre-commit, root TypeScript base config.
- **`packages/shared`** — Zod schemas as the single source of truth for the wire format: pins (discriminated payloads for NOTE/SONG/GIF/EMOJI), chat, auth, constants.
- **`apps/api`** — Fastify 5 + TypeScript skeleton. Env validated by Zod on boot. Security plugins (helmet, strict CORS, signed cookies, rate-limit). JWT cookie auth with anonymous-first identity (`POST /api/auth/anonymous`). Prisma schema with PostGIS extension. Multi-stage Dockerfile, non-root runtime, healthcheck.
- **`apps/web`** — Vite + React 18 + TypeScript skeleton. TanStack Router and TanStack Query wired. Design token system (Tactile Pixel: ink/paper/metal/glass palette, layered elevations, 4px grid, three radii, motion tokens, light/dark/auto themes). Self-hosted Inter, JetBrains Mono, Space Grotesk. UI primitives (`Button`, `Card`). Sticky `TopBar`, mono `StatusBar`, pixel-art `Logo`. Homepage with rotating canvas `PixelGlobe`.
- **Infra** — `infra/compose.yaml` with PostGIS 16 and Redis 7 (api opt-in via Docker profile). PostGIS extension auto-enabled on first boot.
- **CI** — GitHub Actions running format check → typecheck → lint → test → build on every push and PR.
- **Documentation** — `README.md` with stack, layout, quick start, scripts table, and security baseline.
