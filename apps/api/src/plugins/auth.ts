import type { FastifyInstance, FastifyRequest } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { env } from '../lib/env.js';

/**
 * JWT-based session, transported via httpOnly cookie.
 * Token shape kept intentionally minimal — full user record is fetched from DB when needed.
 */
export interface SessionPayload {
  sub: string; // user id
  anon: boolean;
  iat: number;
  exp: number;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Decorator: enforce a valid session on the request, else reply 401. */
    requireSession: (req: FastifyRequest) => Promise<SessionPayload>;
  }
  interface FastifyRequest {
    session?: SessionPayload;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; anon: boolean };
    user: SessionPayload;
  }
}

export async function registerAuth(app: FastifyInstance): Promise<void> {
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    cookie: { cookieName: env.SESSION_COOKIE_NAME, signed: false },
    sign: { expiresIn: `${env.SESSION_TTL_DAYS}d` },
  });

  app.decorate('requireSession', async (req: FastifyRequest): Promise<SessionPayload> => {
    try {
      const payload = await req.jwtVerify<SessionPayload>();
      req.session = payload;
      return payload;
    } catch {
      throw app.httpErrors.unauthorized('Authentication required');
    }
  });
}
