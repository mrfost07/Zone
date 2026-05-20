import type { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

/**
 * Prisma plugin.
 *
 * - Single PrismaClient per process (Prisma manages its own connection pool).
 * - Decorated on the Fastify instance so any handler can access `req.server.prisma`.
 * - Closed gracefully on Fastify shutdown.
 *
 * Note: PostGIS-specific queries (geometry inserts, ST_MakeEnvelope) are issued via
 * `prisma.$executeRaw` / `$queryRaw` from the pins repository — Prisma's typed API does not
 * model the `geography` column directly.
 */
export async function registerPrisma(app: FastifyInstance): Promise<void> {
  const prisma = new PrismaClient({
    log: app.log.level === 'debug' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

  await prisma.$connect();
  app.decorate('prisma', prisma);

  app.addHook('onClose', async (instance) => {
    await instance.prisma.$disconnect();
  });
}
