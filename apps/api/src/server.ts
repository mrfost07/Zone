import Fastify from 'fastify';
import { env } from './lib/env.js';
import { loggerConfig } from './lib/logger.js';
import { registerSecurity } from './plugins/security.js';
import { registerAuth } from './plugins/auth.js';
import { healthRoutes } from './modules/health/routes.js';
import { authRoutes } from './modules/auth/routes.js';

/**
 * Application factory. Returned instance is unbound — the caller decides whether to
 * `listen()` (process entry) or attach to a test harness (vitest).
 */
export async function buildApp() {
  const app = Fastify({
    logger: loggerConfig,
    trustProxy: env.NODE_ENV === 'production',
    bodyLimit: 1024 * 1024, // 1 MB — pins are small; large uploads go through dedicated routes
  });

  await registerSecurity(app);
  await registerAuth(app);

  await app.register(healthRoutes);
  await app.register(authRoutes);

  return app;
}

async function main() {
  const app = await buildApp();
  try {
    await app.listen({ port: env.API_PORT, host: env.API_HOST });
    app.log.info({ port: env.API_PORT, env: env.NODE_ENV }, 'api ready');
  } catch (err) {
    app.log.error(err, 'failed to start');
    process.exit(1);
  }

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, async () => {
      app.log.info({ sig }, 'shutting down');
      await app.close();
      process.exit(0);
    });
  }
}

// Only run when executed directly (not when imported by tests).
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  void main();
}
