-- Zone — initial schema with PostGIS geometry on Pin.
-- This file is hand-written so that we can add the `geography` column and GIST index that
-- Prisma's introspection cannot express. Subsequent migrations can be generated normally.

-- 1. Extensions ---------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Enums --------------------------------------------------------------------
CREATE TYPE "PinType" AS ENUM ('NOTE', 'SONG', 'GIF', 'EMOJI');

-- 3. User ---------------------------------------------------------------------
CREATE TABLE "User" (
    "id"           TEXT PRIMARY KEY,
    "handle"       TEXT NOT NULL UNIQUE,
    "email"        TEXT UNIQUE,
    "passwordHash" TEXT,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL
);
CREATE INDEX "User_createdAt_idx" ON "User" ("createdAt");

-- 4. Room ---------------------------------------------------------------------
CREATE TABLE "Room" (
    "id"        TEXT PRIMARY KEY,
    "slug"      TEXT NOT NULL UNIQUE,
    "ownerId"   TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
    "isPublic"  BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Room_ownerId_idx" ON "Room" ("ownerId");

-- 5. Pin ----------------------------------------------------------------------
CREATE TABLE "Pin" (
    "id"        TEXT PRIMARY KEY,
    "type"      "PinType" NOT NULL,
    "lat"       DOUBLE PRECISION NOT NULL,
    "lng"       DOUBLE PRECISION NOT NULL,
    "geom"      geography(Point, 4326) NOT NULL,
    "payload"   JSONB NOT NULL,
    "authorId"  TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
    "roomId"    TEXT REFERENCES "Room"("id") ON DELETE SET NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3)
);
CREATE INDEX "Pin_roomId_createdAt_idx" ON "Pin" ("roomId", "createdAt" DESC);
CREATE INDEX "Pin_authorId_idx" ON "Pin" ("authorId");
CREATE INDEX "Pin_geom_gist" ON "Pin" USING GIST ("geom");

-- 6. Message ------------------------------------------------------------------
CREATE TABLE "Message" (
    "id"        TEXT PRIMARY KEY,
    "roomId"    TEXT REFERENCES "Room"("id") ON DELETE SET NULL,
    "authorId"  TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
    "body"      VARCHAR(500) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3)
);
CREATE INDEX "Message_roomId_createdAt_idx" ON "Message" ("roomId", "createdAt" DESC);

-- 7. Reaction -----------------------------------------------------------------
CREATE TABLE "Reaction" (
    "pinId"  TEXT NOT NULL REFERENCES "Pin"("id") ON DELETE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "kind"   TEXT NOT NULL,
    PRIMARY KEY ("pinId", "userId", "kind")
);

-- 8. Report -------------------------------------------------------------------
CREATE TABLE "Report" (
    "id"         TEXT PRIMARY KEY,
    "pinId"      TEXT NOT NULL REFERENCES "Pin"("id") ON DELETE CASCADE,
    "reporterId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
    "reason"     VARCHAR(280) NOT NULL,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3)
);
CREATE INDEX "Report_pinId_idx" ON "Report" ("pinId");
CREATE INDEX "Report_resolvedAt_idx" ON "Report" ("resolvedAt");
