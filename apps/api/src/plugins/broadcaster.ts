import type { FastifyInstance } from 'fastify';
import { NOOP_BROADCASTER, type Broadcaster } from '../lib/broadcaster.js';

declare module 'fastify' {
  interface FastifyInstance {
    broadcaster: Broadcaster;
  }
}

/**
 * Registers a placeholder Broadcaster on the Fastify instance. The real Socket.IO
 * implementation will replace this in `plugins/realtime.ts` (registered after).
 *
 * This split lets HTTP routes hold a stable reference to `app.broadcaster` regardless of
 * whether Socket.IO is enabled (e.g. in tests, where realtime is skipped).
 */
export async function registerBroadcaster(app: FastifyInstance): Promise<void> {
  app.decorate('broadcaster', NOOP_BROADCASTER);
}

/** Replace the placeholder once realtime is initialized. */
export function setBroadcaster(app: FastifyInstance, b: Broadcaster): void {
  // Reach through the decorator slot — Fastify allows mutating decorated values.
  (app as unknown as { broadcaster: Broadcaster }).broadcaster = b;
}
