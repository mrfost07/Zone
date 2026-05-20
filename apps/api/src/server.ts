import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { env } from './lib/env.js';
import { loggerConfig } from './lib/logger.js';
import { registerSecurity } from './plugins/security.js';
import { registerAuth } from './plugins/auth.js';
import { registerPrisma } from './plugins/prisma.js';
import { registerBroadcaster } from './plugins/broadcaster.js';
import { registerRealtime } from './plugins/realtime.js';
import { registerErrorMapper } from './plugins/error-mapper.js';
import { registerObservability } from './lib/observability.js';
import { healthRoutes } from './modules/health/routes.js';
import { authRoutes } from './modules/auth/routes.js';
import { pinRoutes } from './modules/pins/routes.js';
import { chatRoutes } from './modules/chat/routes.js';
import { roomRoutes } from './modules/rooms/routes.js';
import { mediaRoutes } from './modules/media/routes.js';
import { captchaRoutes } from './modules/captcha/routes.js';
import { moderationRoutes } from './modules/moderation/routes.js';

interface BuildOptions {
  /** Skip Socket.IO for tests that exercise HTTP only. */
  skipRealtime?: boolean;
}

/**
 * Application factory. Returned instance is unbound — the caller decides whether to
 * `listen()` (process entry) or attach to a test harness.
 */
export async function buildApp(opts: BuildOptions = {}) {
  const app = Fastify({
    logger: loggerConfig,
    trustProxy: env.NODE_ENV === 'production',
    bodyLimit: 1024 * 1024,
    genReqId: () => `req_${randomUUID()}`,
    requestIdHeader: 'x-request-id',
  });

  await registerObservability(app);
  await registerErrorMapper(app);
  await registerSecurity(app);
  await registerAuth(app);
  await registerPrisma(app);
  await registerBroadcaster(app);

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(captchaRoutes);
  await app.register(pinRoutes);
  await app.register(chatRoutes);
  await app.register(roomRoutes);
  await app.register(mediaRoutes);
  await app.register(moderationRoutes);

  if (!opts.skipRealtime) {
    await app.register(registerRealtime);
  }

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

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  void main();
}
