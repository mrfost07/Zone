import type { PrismaClient } from '@prisma/client';
import type { ChatMessage } from '@zone/shared';

interface MessageRow {
  id: string;
  roomId: string | null;
  authorId: string;
  authorHandle: string;
  body: string;
  createdAt: Date;
}

/**
 * Chat repository.
 *
 * Messages are append-only and short (varchar 500). For history we paginate by `createdAt`
 * descending; cursor support can be added when traffic warrants it.
 *
 * Soft delete: deletedAt is set instead of physical deletion so moderation can review.
 * Reads filter `deletedAt IS NULL`.
 */
export class ChatRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async insert(args: {
    authorId: string;
    body: string;
    roomId: string | null;
  }): Promise<ChatMessage> {
    const id = `msg_${cuid()}`;
    await this.prisma.$executeRaw`
      INSERT INTO "Message" ("id","roomId","authorId","body","createdAt")
      VALUES (${id}, ${args.roomId}, ${args.authorId}, ${args.body}, NOW())
    `;
    const found = await this.findById(id);
    if (!found) throw new Error('Message disappeared after insert');
    return found;
  }

  async findById(id: string): Promise<ChatMessage | null> {
    const rows = await this.prisma.$queryRaw<MessageRow[]>`
      SELECT m."id", m."roomId", m."authorId", u."handle" AS "authorHandle",
             m."body", m."createdAt"
      FROM "Message" m
      JOIN "User" u ON u."id" = m."authorId"
      WHERE m."id" = ${id} AND m."deletedAt" IS NULL
      LIMIT 1
    `;
    const row = rows[0];
    return row ? this.toWire(row) : null;
  }

  async listRecent(roomId: string | null, limit: number): Promise<ChatMessage[]> {
    const capped = Math.max(1, Math.min(limit, 100));
    const rows = await this.prisma.$queryRaw<MessageRow[]>`
      SELECT m."id", m."roomId", m."authorId", u."handle" AS "authorHandle",
             m."body", m."createdAt"
      FROM "Message" m
      JOIN "User" u ON u."id" = m."authorId"
      WHERE m."deletedAt" IS NULL
        AND ${roomId ?? null}::text IS NOT DISTINCT FROM m."roomId"
      ORDER BY m."createdAt" DESC
      LIMIT ${capped}
    `;
    return rows.map((r) => this.toWire(r)).reverse(); // chronological
  }

  private toWire(row: MessageRow): ChatMessage {
    return {
      id: row.id,
      roomId: row.roomId,
      authorId: row.authorId,
      authorHandle: row.authorHandle,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    };
  }
}

function cuid(): string {
  const ts = Date.now().toString(36);
  const rand = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 36).toString(36),
  ).join('');
  return `${ts}${rand}`;
}
