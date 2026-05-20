# Changelog

All notable changes to this project will be documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
