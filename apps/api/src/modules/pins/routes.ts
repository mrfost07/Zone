import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  BoundingBoxSchema,
  CreatePinInputSchema,
  PIN_TYPES,
  RATE_LIMITS,
  LIMITS,
} from '@zone/shared';
import { PinRepository } from './repo.js';
import { PinService, PinValidationError } from './service.js';
import { verifyChallenge } from '../../lib/pow.js';
import { checkAndRecord } from '../../lib/spam-guard.js';

const BboxQueryStringSchema = {
  type: 'object',
  properties: {
    bbox: { type: 'string' },
    roomId: { type: 'string' },
    type: { type: 'string', enum: PIN_TYPES as unknown as string[] },
    limit: { type: 'string' },
  },
  additionalProperties: false,
};

/** Inbound captcha solution attached to anonymous-user pin creates. */
const CaptchaSolutionSchema = z
  .object({ challenge: z.string().length(32), nonce: z.string().min(1).max(64) })
  .strict();

/**
 * Pin routes.
 *
 * Wire-format contracts come from `@zone/shared`. Per-route rate limits are tighter than the
 * global ceiling: pin creation is intentionally slow to discourage spam.
 */
export async function pinRoutes(app: FastifyInstance): Promise<void> {
  const repo = new PinRepository(app.prisma);
  const service = new PinService(repo, app.broadcaster);

  // ---- GET /api/pins -----------------------------------------------------
  app.get(
    '/api/pins',
    {
      schema: { querystring: BboxQueryStringSchema },
    },
    async (req) => {
      const q = parseQuery(req.query as Record<string, string | undefined>);
      const pins = await repo.list({
        bbox: q.bbox,
        roomId: q.roomId ?? null,
        type: q.type,
        limit: q.limit,
      });
      return { pins, nextCursor: null };
    },
  );

  // ---- POST /api/pins ----------------------------------------------------
  app.post(
    '/api/pins',
    {
      preHandler: app.requireSession,
      config: {
        rateLimit: { max: RATE_LIMITS.PIN_CREATE_PER_MIN, timeWindow: '1 minute' },
      },
    },
    async (req, reply) => {
      // Split the captcha solution out of the body before validating the rest with the
      // strict shared schema (which rejects unknown keys). The captcha field is a server
      // concern — the wire contract for `CreatePinInput` deliberately doesn't model it.
      const raw = (req.body ?? {}) as Record<string, unknown>;
      const { captcha: rawCaptcha, ...rest } = raw;

      const parsed = CreatePinInputSchema.safeParse(rest);
      if (!parsed.success) {
        return reply.badRequest('Invalid pin payload');
      }

      // Anonymous accounts must include a valid PoW captcha solution.
      if (req.session!.anon) {
        const cap = CaptchaSolutionSchema.safeParse(rawCaptcha);
        if (!cap.success || !verifyChallenge(cap.data)) {
          return reply.code(428).send({
            error: 'CaptchaRequired',
            message: 'solve a fresh challenge from /api/captcha/challenge',
            requestId: req.id,
          });
        }
      }

      // Server-side spam heuristics — burst + geo-cluster checks.
      const guard = checkAndRecord(req.session!.sub, parsed.data.lat, parsed.data.lng);
      if (!guard.ok) {
        reply.header('Retry-After', String(Math.ceil(guard.retryAfterMs / 1000)));
        return reply.code(429).send({
          error: 'SpamCooldown',
          message: `cool down (${guard.reason})`,
          retryAfterMs: guard.retryAfterMs,
          requestId: req.id,
        });
      }

      try {
        const pin = await service.create(req.session!.sub, parsed.data);
        reply.code(201);
        return pin;
      } catch (err) {
        if (err instanceof PinValidationError) return reply.badRequest(err.message);
        throw err;
      }
    },
  );

  // ---- PATCH /api/pins/:id  (note text only) -----------------------------
  app.patch<{ Params: { id: string }; Body: { text: string } }>(
    '/api/pins/:id',
    {
      preHandler: app.requireSession,
      schema: {
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      },
    },
    async (req, reply) => {
      const body = z.object({ text: z.string().min(1).max(LIMITS.NOTE_TEXT_MAX) }).safeParse(req.body);
      if (!body.success) return reply.badRequest('text required');
      const updated = await service.updateNote(req.params.id, req.session!.sub, body.data.text);
      if (!updated) return reply.notFound('Pin not found or not owned by you');
      return updated;
    },
  );

  // ---- DELETE /api/pins/:id ----------------------------------------------
  app.delete<{ Params: { id: string } }>(
    '/api/pins/:id',
    {
      preHandler: app.requireSession,
    },
    async (req, reply) => {
      const ok = await service.deleteOwn(req.params.id, req.session!.sub);
      if (!ok) return reply.notFound('Pin not found or not owned by you');
      return { ok: true };
    },
  );

  // ---- POST /api/pins/:id/react -----------------------------------------
  // Toggle a reaction. Server returns the new total count for that kind.
  // Allowlisted kinds keep this from becoming a free-text bag.
  const REACTION_KINDS = new Set(['heart', 'fire', 'eyes', 'star', 'laugh']);
  const ReactionInput = z.object({ kind: z.string().min(1).max(16) }).strict();

  app.post<{ Params: { id: string } }>(
    '/api/pins/:id/react',
    {
      preHandler: app.requireSession,
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const parsed = ReactionInput.safeParse(req.body);
      if (!parsed.success) return reply.badRequest('invalid reaction body');
      if (!REACTION_KINDS.has(parsed.data.kind)) return reply.badRequest('unknown reaction kind');
      const count = await repo.toggleReaction(req.params.id, req.session!.sub, parsed.data.kind);
      app.broadcaster.broadcastPinReaction(req.params.id, parsed.data.kind, count);
      return { id: req.params.id, kind: parsed.data.kind, count };
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Query parsing                                                              */
/* -------------------------------------------------------------------------- */

function parseQuery(q: Record<string, string | undefined>): {
  bbox?: ReturnType<typeof BoundingBoxSchema.parse>;
  roomId?: string | null;
  type?: (typeof PIN_TYPES)[number];
  limit: number;
} {
  let bbox: ReturnType<typeof BoundingBoxSchema.parse> | undefined;
  if (q.bbox) {
    const parts = q.bbox.split(',').map((s) => Number.parseFloat(s));
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
      const [south, west, north, east] = parts as [number, number, number, number];
      const candidate = BoundingBoxSchema.safeParse({ south, west, north, east });
      if (candidate.success) bbox = candidate.data;
    }
  }
  const limit = q.limit
    ? Math.min(
        LIMITS.PIN_QUERY_LIMIT_MAX,
        Math.max(1, Number.parseInt(q.limit, 10) || LIMITS.PIN_QUERY_LIMIT_DEFAULT),
      )
    : LIMITS.PIN_QUERY_LIMIT_DEFAULT;
  return {
    bbox,
    roomId: q.roomId ?? undefined,
    type: q.type as (typeof PIN_TYPES)[number] | undefined,
    limit,
  };
}
