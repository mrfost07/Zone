import type { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import cookie from '@fastify/cookie';
import sensible from '@fastify/sensible';
import { RATE_LIMITS } from '@zone/shared';
import { env } from '../lib/env.js';

/**
 * Register baseline security plugins. Order matters:
 *   1. helmet  — sets defensive HTTP headers (HSTS, CSP, etc.) on all responses
 *   2. cors    — strict allowlist; credentials enabled for cookie-based auth
 *   3. cookie  — required by auth module to read/write session cookies
 *   4. rateLimit — global ceiling; per-route overrides applied in the route definitions
 *   5. sensible — adds httpErrors helper (e.g. reply.unauthorized())
 */
export async function registerSecurity(app: FastifyInstance): Promise<void> {
  await app.register(helmet, {
    contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(cookie, {
    secret: env.JWT_SECRET,
    parseOptions: { sameSite: 'strict', httpOnly: true, secure: env.NODE_ENV === 'production' },
  });

  await app.register(rateLimit, {
    max: RATE_LIMITS.GENERAL_PER_MIN,
    timeWindow: '1 minute',
    allowList: env.NODE_ENV === 'test' ? ['127.0.0.1'] : [],
  });

  await app.register(sensible);
}
