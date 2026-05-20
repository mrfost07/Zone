import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { PinRepository } from '../pins/repo.js';
import { UserRepository } from '../users/repo.js';

/**
 * Moderation module.
 *
 * - POST /api/pins/:id/report   : any authenticated user can report a pin
 * - GET  /api/moderation/queue  : moderator-only, lists pins with open reports
 * - POST /api/moderation/pins/:id/hide   : moderator hides a pin
 * - POST /api/moderation/pins/:id/restore: moderator un-hides a pin
 *
 * Authorization: a `requireModerator` preHandler resolves the session user, checks the
 * `role` column, and returns 403 to non-moderators. Anonymous users are always 401.
 */
const ReportSchema = z.object({ reason: z.string().trim().min(1).max(280) }).strict();

export async function moderationRoutes(app: FastifyInstance): Promise<void> {
  const pins = new PinRepository(app.prisma);
  const users = new UserRepository(app.prisma);

  async function requireModerator(req: FastifyRequest): Promise<void> {
    await app.requireSession(req);
    const user = await users.findById(req.session!.sub);
    if (!user) throw app.httpErrors.unauthorized('session user not found');
    if (user.role !== 'moderator' && user.role !== 'admin') {
      throw app.httpErrors.forbidden('moderator privileges required');
    }
  }

  // ---- Report a pin -----------------------------------------------------
  app.post<{ Params: { id: string } }>(
    '/api/pins/:id/report',
    {
      preHandler: app.requireSession,
      config: { rateLimit: { max: 20, timeWindow: '1 hour' } },
    },
    async (req, reply) => {
      const body = ReportSchema.safeParse(req.body);
      if (!body.success) return reply.badRequest('invalid report');
      const id = `rep_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      try {
        await app.prisma.$executeRaw`
          INSERT INTO "Report" ("id","pinId","reporterId","reason","createdAt")
          VALUES (${id}, ${req.params.id}, ${req.session!.sub}, ${body.data.reason}, NOW())
        `;
      } catch {
        return reply.notFound('pin not found');
      }
      reply.code(202);
      return { ok: true };
    },
  );

  // ---- Queue ------------------------------------------------------------
  app.get(
    '/api/moderation/queue',
    { preHandler: requireModerator },
    async () => {
      const rows = await app.prisma.$queryRaw<
        {
          pinId: string;
          reportCount: bigint;
          firstReportAt: Date;
          lastReason: string;
          authorHandle: string;
          createdAt: Date;
        }[]
      >`
        SELECT
          r."pinId" AS "pinId",
          COUNT(*) AS "reportCount",
          MIN(r."createdAt") AS "firstReportAt",
          (ARRAY_AGG(r."reason" ORDER BY r."createdAt" DESC))[1] AS "lastReason",
          u."handle" AS "authorHandle",
          p."createdAt"
        FROM "Report" r
        JOIN "Pin" p ON p."id" = r."pinId"
        JOIN "User" u ON u."id" = p."authorId"
        WHERE r."resolvedAt" IS NULL AND p."deletedAt" IS NULL
        GROUP BY r."pinId", u."handle", p."createdAt"
        ORDER BY "firstReportAt" ASC
        LIMIT 100
      `;
      return {
        items: rows.map((r) => ({
          pinId: r.pinId,
          reportCount: Number(r.reportCount),
          firstReportAt: r.firstReportAt.toISOString(),
          lastReason: r.lastReason,
          authorHandle: r.authorHandle,
          pinCreatedAt: r.createdAt.toISOString(),
        })),
      };
    },
  );

  // ---- Hide / restore ---------------------------------------------------
  app.post<{ Params: { id: string } }>(
    '/api/moderation/pins/:id/hide',
    { preHandler: requireModerator },
    async (req, reply) => {
      const ok = await pins.setHidden(req.params.id, true);
      if (!ok) return reply.notFound();
      await app.prisma.$executeRaw`
        UPDATE "Report" SET "resolvedAt" = NOW() WHERE "pinId" = ${req.params.id} AND "resolvedAt" IS NULL
      `;
      return { ok: true };
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/moderation/pins/:id/restore',
    { preHandler: requireModerator },
    async (req, reply) => {
      const ok = await pins.setHidden(req.params.id, false);
      if (!ok) return reply.notFound();
      return { ok: true };
    },
  );
}
