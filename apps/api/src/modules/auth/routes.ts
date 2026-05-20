import type { FastifyInstance } from 'fastify';
import { LoginInputSchema, SessionSchema, UpgradeAccountInputSchema, type Session } from '@zone/shared';
import argon2 from 'argon2';
import { env } from '../../lib/env.js';
import { UserRepository } from '../users/repo.js';

const ARGON2_OPTS = {
  type: argon2.argon2id,
  // Reasonable defaults for an interactive auth path; tune via load testing.
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Auth routes.
 *
 *   POST /api/auth/anonymous : create a fresh anon user, set session cookie
 *   POST /api/auth/upgrade   : attach email + password to current anon account
 *   POST /api/auth/login     : sign in with email + password
 *   POST /api/auth/logout    : clear cookie
 *   GET  /api/auth/me        : return the current session
 *
 * All replies that contain a session are validated against `SessionSchema` before being
 * sent — this guards against drift between the DB and the wire contract.
 */
export async function authRoutes(app: FastifyInstance): Promise<void> {
  const users = new UserRepository(app.prisma);

  function setSessionCookie(reply: import('fastify').FastifyReply, token: string): number {
    const ttlSeconds = env.SESSION_TTL_DAYS * 24 * 60 * 60;
    reply.setCookie(env.SESSION_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: env.NODE_ENV === 'production',
      maxAge: ttlSeconds,
    });
    return ttlSeconds;
  }

  function toSession(
    user: { id: string; handle: string; email: string | null; createdAt: Date },
    ttlSeconds: number,
  ): Session {
    return SessionSchema.parse({
      user: {
        id: user.id,
        handle: user.handle,
        isAnonymous: user.email === null,
        createdAt: user.createdAt.toISOString(),
      },
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    });
  }

  app.post('/api/auth/anonymous', async (_req, reply) => {
    const user = await users.createAnonymous();
    const token = await reply.jwtSign({ sub: user.id, anon: true });
    const ttl = setSessionCookie(reply, token);
    return toSession(user, ttl);
  });

  app.post('/api/auth/upgrade', { preHandler: app.requireSession }, async (req, reply) => {
    const parsed = UpgradeAccountInputSchema.safeParse(req.body);
    if (!parsed.success) return reply.badRequest('invalid upgrade body');

    const me = await users.findById(req.session!.sub);
    if (!me) return reply.notFound('user not found');
    if (me.email) return reply.conflict('account already upgraded');

    const existing = await users.findByEmail(parsed.data.email);
    if (existing) return reply.conflict('email already in use');

    const passwordHash = await argon2.hash(parsed.data.password, ARGON2_OPTS);
    const updated = await users.upgradeToAccount(me.id, parsed.data.email, passwordHash);

    // Re-issue a non-anon JWT so subsequent requests reflect the upgraded state.
    const token = await reply.jwtSign({ sub: updated.id, anon: false });
    const ttl = setSessionCookie(reply, token);
    return toSession(updated, ttl);
  });

  app.post('/api/auth/login', async (req, reply) => {
    const parsed = LoginInputSchema.safeParse(req.body);
    if (!parsed.success) return reply.badRequest('invalid login body');

    const user = await users.findByEmail(parsed.data.email);
    // Constant-time-ish: always run a hash verify even if the user is missing,
    // so timing differences don't leak which emails are registered.
    const dummyHash =
      '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const ok = await argon2.verify(user?.passwordHash ?? dummyHash, parsed.data.password).catch(() => false);
    if (!user || !user.passwordHash || !ok) return reply.unauthorized('invalid credentials');

    const token = await reply.jwtSign({ sub: user.id, anon: false });
    const ttl = setSessionCookie(reply, token);
    return toSession(user, ttl);
  });

  app.post('/api/auth/logout', async (_req, reply) => {
    reply.clearCookie(env.SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: app.requireSession }, async (req, reply) => {
    const user = await users.findById(req.session!.sub);
    if (!user) return reply.unauthorized('session user not found');
    const ttl = Math.max(0, req.session!.exp - Math.floor(Date.now() / 1000));
    return toSession(user, ttl);
  });
}
