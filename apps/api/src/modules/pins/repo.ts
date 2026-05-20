import type { PrismaClient } from '@prisma/client';
import type { BoundingBox, Pin, PinPayload, PinType } from '@zone/shared';

export interface CreatePinArgs {
  authorId: string;
  type: PinType;
  lat: number;
  lng: number;
  payload: PinPayload;
  roomId: string | null;
}

export interface ListPinsArgs {
  bbox?: BoundingBox;
  roomId?: string | null;
  type?: PinType;
  limit: number;
}

interface PinRow {
  id: string;
  type: PinType;
  lat: number;
  lng: number;
  payload: PinPayload;
  authorId: string;
  authorHandle: string;
  roomId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Pin repository.
 *
 * Spatial queries:
 *  - We persist a `geography(Point, 4326)` column alongside lat/lng so that PostGIS can use
 *    the GIST index to answer "pins inside this viewport bbox" in O(log n).
 *  - Inserts use ST_SetSRID(ST_MakePoint(...), 4326)::geography.
 *  - Bbox lookups use ST_MakeEnvelope(west, south, east, north, 4326)::geography &&
 *    "geom" — the `&&` operator is index-friendly.
 *
 * Soft delete: we never DELETE rows during normal operation — `deletedAt` is set instead so
 * audit/moderation can review history. Queries always filter `deletedAt IS NULL`.
 */
export class PinRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(args: CreatePinArgs): Promise<Pin> {
    const id = `pin_${cuid()}`;
    // Raw insert because we need to compute `geom` from lat/lng.
    await this.prisma.$executeRaw`
      INSERT INTO "Pin" ("id","type","lat","lng","geom","payload","authorId","roomId","createdAt","updatedAt")
      VALUES (
        ${id},
        ${args.type}::"PinType",
        ${args.lat},
        ${args.lng},
        ST_SetSRID(ST_MakePoint(${args.lng}, ${args.lat}), 4326)::geography,
        ${JSON.stringify(args.payload)}::jsonb,
        ${args.authorId},
        ${args.roomId},
        NOW(),
        NOW()
      )
    `;
    const created = await this.findById(id);
    if (!created) throw new Error('Pin disappeared after insert');
    return created;
  }

  async findById(id: string): Promise<Pin | null> {
    const rows = await this.prisma.$queryRaw<PinRow[]>`
      SELECT
        p."id", p."type", p."lat", p."lng", p."payload",
        p."authorId", u."handle" AS "authorHandle",
        p."roomId", p."createdAt", p."updatedAt"
      FROM "Pin" p
      JOIN "User" u ON u."id" = p."authorId"
      WHERE p."id" = ${id} AND p."deletedAt" IS NULL AND p."hiddenAt" IS NULL
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toWire(row) : null;
  }

  async list(args: ListPinsArgs): Promise<Pin[]> {
    const limit = Math.max(1, Math.min(args.limit, 500));

    if (args.bbox) {
      const { south, west, north, east } = args.bbox;
      const rows = await this.prisma.$queryRaw<PinRow[]>`
        SELECT
          p."id", p."type", p."lat", p."lng", p."payload",
          p."authorId", u."handle" AS "authorHandle",
          p."roomId", p."createdAt", p."updatedAt"
        FROM "Pin" p
        JOIN "User" u ON u."id" = p."authorId"
        WHERE p."deletedAt" IS NULL
          AND p."hiddenAt" IS NULL
          AND ${args.roomId ?? null}::text IS NOT DISTINCT FROM p."roomId"
          AND p."geom" && ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)::geography
        ORDER BY p."createdAt" DESC
        LIMIT ${limit}
      `;
      return rows.map((r) => this.toWire(r));
    }

    // Non-spatial path: simple recency feed.
    const rows = await this.prisma.$queryRaw<PinRow[]>`
      SELECT
        p."id", p."type", p."lat", p."lng", p."payload",
        p."authorId", u."handle" AS "authorHandle",
        p."roomId", p."createdAt", p."updatedAt"
      FROM "Pin" p
      JOIN "User" u ON u."id" = p."authorId"
      WHERE p."deletedAt" IS NULL
        AND p."hiddenAt" IS NULL
        AND ${args.roomId ?? null}::text IS NOT DISTINCT FROM p."roomId"
      ORDER BY p."createdAt" DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => this.toWire(r));
  }

  async setHidden(id: string, hidden: boolean): Promise<boolean> {
    const result = hidden
      ? await this.prisma.$executeRaw`
          UPDATE "Pin" SET "hiddenAt" = NOW(), "updatedAt" = NOW()
          WHERE "id" = ${id} AND "deletedAt" IS NULL
        `
      : await this.prisma.$executeRaw`
          UPDATE "Pin" SET "hiddenAt" = NULL, "updatedAt" = NOW()
          WHERE "id" = ${id} AND "deletedAt" IS NULL
        `;
    return result === 1;
  }

  /**
   * Toggle a reaction on a pin. Returns the new reaction count for that kind, so the
   * caller can broadcast a stable snapshot rather than emitting +1/-1 deltas.
   */
  async toggleReaction(pinId: string, userId: string, kind: string): Promise<number> {
    // INSERT … ON CONFLICT DO NOTHING returns rows affected: 1 if added, 0 if existed.
    const inserted = await this.prisma.$executeRaw`
      INSERT INTO "Reaction" ("pinId","userId","kind") VALUES (${pinId}, ${userId}, ${kind})
      ON CONFLICT ("pinId","userId","kind") DO NOTHING
    `;
    if (inserted === 0) {
      // Existed -> remove (toggle off).
      await this.prisma.$executeRaw`
        DELETE FROM "Reaction" WHERE "pinId" = ${pinId} AND "userId" = ${userId} AND "kind" = ${kind}
      `;
    }
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM "Reaction" WHERE "pinId" = ${pinId} AND "kind" = ${kind}
    `;
    return Number(rows[0]?.count ?? 0);
  }

  async softDelete(id: string, requesterId: string): Promise<boolean> {
    const result = await this.prisma.$executeRaw`
      UPDATE "Pin" SET "deletedAt" = NOW(), "updatedAt" = NOW()
      WHERE "id" = ${id} AND "authorId" = ${requesterId} AND "deletedAt" IS NULL
    `;
    return result === 1;
  }

  async updateNoteText(id: string, requesterId: string, text: string): Promise<Pin | null> {
    const rows = await this.prisma.$queryRaw<{ payload: PinPayload }[]>`
      SELECT "payload" FROM "Pin" WHERE "id" = ${id} AND "authorId" = ${requesterId}
        AND "deletedAt" IS NULL AND "type" = 'NOTE'
      LIMIT 1
    `;
    if (rows.length === 0) return null;
    const next = { type: 'NOTE' as const, text };
    await this.prisma.$executeRaw`
      UPDATE "Pin" SET "payload" = ${JSON.stringify(next)}::jsonb, "updatedAt" = NOW()
      WHERE "id" = ${id}
    `;
    return this.findById(id);
  }

  private toWire(row: PinRow): Pin {
    return {
      id: row.id,
      type: row.type,
      lat: row.lat,
      lng: row.lng,
      payload: row.payload,
      authorId: row.authorId,
      authorHandle: row.authorHandle,
      roomId: row.roomId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

/**
 * Tiny CUID-ish id generator. We avoid pulling in the full `cuid` package — a 16-byte
 * random suffix is plenty for our id space.
 */
function cuid(): string {
  const ts = Date.now().toString(36);
  const rand = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 36).toString(36),
  ).join('');
  return `${ts}${rand}`;
}
