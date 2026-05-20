import type { FastifyInstance } from 'fastify';
import { randomBytes } from 'node:crypto';
import { SessionSchema, type Session } from '@zone/shared';
import { env } from '../../lib/env.js';

/**
 * Generate a short, friendly anonymous handle. Not cryptographic — just a label.
 * Real handle uniqueness is enforced at the DB layer once we add Prisma.
 */
function makeAnonHandle(): string {
  const suffix = randomBytes(4).toString('hex'); // 8 chars
  return `traveler-${suffix}`;
}

/**
 * Auth routes.
 *
 * `POST /api/auth/anonymous` — issues a session for a brand-new anonymous identity.
 *   Sets an httpOnly, SameSite=Strict cookie carrying the JWT. Body is the public Session.
 *
 *   In this skeleton we stub the user record (no DB writes yet). Step 7 will persist via Prisma
 *   so that pin/chat ownership is durable across sessions.
 */
export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/anonymous', async (req, reply) => {
    const userId = `usr_${randomBytes(12).toString('hex')}`;
    const handle = makeAnonHandle();
    const createdAt = new Date().toISOString();

    const token = await reply.jwtSign({ sub: userId, anon: true });
    const ttlSeconds = env.SESSION_TTL_DAYS * 24 * 60 * 60;

    reply.setCookie(env.SESSION_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: env.NODE_ENV === 'production',
      maxAge: ttlSeconds,
    });

    const session: Session = {
      user: { id: userId, handle, isAnonymous: true, createdAt },
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };

    // Validate outbound shape against the contract — guards against drift.
    return SessionSchema.parse(session);
  });

  app.post('/api/auth/logout', async (_req, reply) => {
    reply.clearCookie(env.SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: app.requireSession }, async (req) => {
    // Skeleton: echo session claims. Real implementation joins to the User table.
    const s = req.session!;
    return {
      user: {
        id: s.sub,
        handle: 'traveler',
        isAnonymous: s.anon,
        createdAt: new Date(s.iat * 1000).toISOString(),
      },
      expiresAt: new Date(s.exp * 1000).toISOString(),
    };
  });
}
