# Zone

> An interactive world map where anyone can drop a note, a song, a gif, or a chat — pinned to any point on Earth. Anonymous by default.

This repository is a **pnpm monorepo** containing the web client, the API, and the shared schema package.

## Status

Foundation scaffold (steps 1–5 of the build plan). The skeleton is runnable; the map, pin creation, chat, and rooms land in subsequent PRs.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | Vite, React 18, TypeScript, TanStack Router, TanStack Query, Zustand, Leaflet (lazy-loaded) |
| Backend | Node 22, Fastify 5, TypeScript, Socket.IO, Prisma, Argon2 |
| Database | PostgreSQL 16 + PostGIS |
| Cache / pub-sub | Redis 7 |
| Shared | Zod schemas (`@zone/shared`) |
| Tooling | pnpm 9 workspaces, Turbo, ESLint flat config, Prettier, Husky, Vitest |
| Hosting (target) | Vercel (web), Fly.io (api/db/redis) |

## Repository layout

```
zone/
  apps/
    api/        Fastify backend (see apps/api/README later)
    web/        React frontend
  packages/
    shared/     Zod schemas + types shared between web and api
  infra/
    compose.yaml         Local dev: postgres + redis (+ optional api)
    docker/postgres-init.sql
  .github/workflows/ci.yml
```

## Prerequisites

- Node.js 22 (`.nvmrc`)
- pnpm 9.12 (`packageManager` in `package.json`)
- Docker (for postgres + redis locally)

## Quick start

```bash
# 1. Install
pnpm install

# 2. Copy env, generate a real JWT secret (>=32 chars)
cp .env.example .env
# edit .env and set JWT_SECRET

# 3. Boot postgres + redis
docker compose -f infra/compose.yaml up -d

# 4. Apply database schema (after Prisma migrations land in a later step)
# pnpm --filter @zone/api prisma:migrate

# 5. Run web + api in parallel
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:4000 — health check at `/health`

## Scripts (root)

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run all apps in dev mode (turbo) |
| `pnpm build` | Build all apps + packages |
| `pnpm typecheck` | TypeScript check across the monorepo |
| `pnpm lint` | ESLint across the monorepo |
| `pnpm test` | Vitest (unit) across the monorepo |
| `pnpm format` | Prettier write |
| `pnpm format:check` | Prettier check (used in CI) |

## Architecture

See `apps/api/src/server.ts` for the Fastify factory and `apps/web/src/main.tsx` for the React entry. Pin/chat/auth contracts live in `packages/shared` so the client and server cannot drift.

Security baseline:

- Helmet headers, strict CORS allowlist, `@fastify/rate-limit`
- JWT in httpOnly + SameSite=Strict cookies
- Argon2id password hashing (when accounts are upgraded)
- All user content sanitized server-side with DOMPurify before persistence
- External API keys (Giphy) stay server-side; clients call internal proxy routes

## License

MIT.
