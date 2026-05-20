import type { FastifyInstance } from 'fastify';

/**
 * Liveness/readiness endpoint. Intentionally lightweight — no DB ping here so that a
 * temporarily-degraded database does not cause container restarts. A separate `/ready`
 * endpoint will exist for full readiness checks.
 */
export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));
}
