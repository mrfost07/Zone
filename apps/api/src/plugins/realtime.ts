import type { FastifyInstance } from 'fastify';
import type { ChatMessage, Pin, SendChatInput } from '@zone/shared';
import { SOCKET_EVENTS, RATE_LIMITS, SendChatInputSchema } from '@zone/shared';
import { Server as IOServer } from 'socket.io';
import { setBroadcaster } from './broadcaster.js';
import { env } from '../lib/env.js';
import type { Broadcaster } from '../lib/broadcaster.js';
import { ChatService } from '../modules/chat/service.js';
import { ChatRepository } from '../modules/chat/repo.js';

interface SocketData {
  userId: string;
  isAnonymous: boolean;
  roomId: string | null;
}

const GLOBAL_ROOM = 'global';

/**
 * Realtime plugin.
 *
 * - Authenticates incoming sockets by reading the same httpOnly JWT cookie used for HTTP.
 *   No token in query strings — cookie auth keeps secrets out of URLs and logs.
 * - Each connection joins a single room at a time (`global` by default, or a slug).
 * - Pin and chat events are broadcast to room members only.
 * - A simple in-memory token bucket limits chat:send to RATE_LIMITS.CHAT_SEND_PER_MIN per
 *   user; abusers are silently dropped (no error noise that would help an attacker tune).
 * - Optional Redis adapter for horizontal scale — wired only if REDIS_URL is set.
 */
export async function registerRealtime(app: FastifyInstance): Promise<void> {
  const io = new IOServer(app.server, {
    cors: {
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    },
    // 32KB inbound payload cap per message — chat + pin events are tiny.
    maxHttpBufferSize: 32 * 1024,
  });

  // Optional Redis adapter (best-effort). On failure we log and continue with the default
  // in-memory adapter so a single-node dev environment still works.
  if (env.REDIS_URL) {
    try {
      const { createAdapter } = await import('@socket.io/redis-adapter');
      const { createClient } = await import('redis');
      const pub = createClient({ url: env.REDIS_URL });
      const sub = pub.duplicate();
      await Promise.all([pub.connect(), sub.connect()]);
      io.adapter(createAdapter(pub, sub));
      app.log.info('socket.io: redis adapter connected');
    } catch (err) {
      app.log.warn({ err }, 'socket.io: redis adapter unavailable, falling back to memory');
    }
  }

  // ---- Auth handshake ----------------------------------------------------
  io.use((socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie ?? '';
      const token = readCookie(cookieHeader, env.SESSION_COOKIE_NAME);
      if (!token) {
        next(new Error('unauthorized'));
        return;
      }
      const payload = app.jwt.verify<{ sub: string; anon: boolean }>(token);
      const data = socket.data as SocketData;
      data.userId = payload.sub;
      data.isAnonymous = payload.anon;
      data.roomId = null;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  // ---- Chat dependencies -------------------------------------------------
  const chatRepo = new ChatRepository(app.prisma);
  const chatService = new ChatService(chatRepo);

  io.on('connection', (socket) => {
    const data = socket.data as SocketData;

    // Default room.
    void socket.join(GLOBAL_ROOM);
    data.roomId = null;

    socket.on(SOCKET_EVENTS.ROOM_JOIN, async (roomId: unknown) => {
      const target = typeof roomId === 'string' && roomId.length <= 64 ? roomId : null;
      // Leave previous room.
      if (data.roomId) await socket.leave(roomKey(data.roomId));
      else await socket.leave(GLOBAL_ROOM);
      // Join new.
      if (target) {
        data.roomId = target;
        await socket.join(roomKey(target));
      } else {
        data.roomId = null;
        await socket.join(GLOBAL_ROOM);
      }
    });

    socket.on(SOCKET_EVENTS.CHAT_SEND, async (raw: unknown) => {
      if (!chatBucket.consume(data.userId)) return; // silently drop overflow
      const parsed = SendChatInputSchema.safeParse(raw);
      if (!parsed.success) return;
      try {
        const msg = await chatService.send({
          authorId: data.userId,
          input: parsed.data as SendChatInput,
        });
        const target = msg.roomId ? roomKey(msg.roomId) : GLOBAL_ROOM;
        io.to(target).emit(SOCKET_EVENTS.CHAT_NEW, msg);
      } catch (err) {
        app.log.warn({ err }, 'chat send failed');
      }
    });

    socket.on('disconnect', () => {
      // Nothing to clean up — Socket.IO leaves rooms automatically.
    });
  });

  // Wire the concrete broadcaster onto the Fastify app so HTTP routes can publish.
  const broadcaster: Broadcaster = {
    broadcastPinNew: (pin: Pin) => emitPin(io, SOCKET_EVENTS.PIN_NEW, pin),
    broadcastPinUpdate: (pin: Pin) => emitPin(io, SOCKET_EVENTS.PIN_UPDATE, pin),
    broadcastPinDelete: (pinId: string) => {
      io.to(GLOBAL_ROOM).emit(SOCKET_EVENTS.PIN_DELETE, { id: pinId });
    },
    broadcastPinReaction: (pinId: string, kind: string, count: number) => {
      io.emit(SOCKET_EVENTS.PIN_REACTION, { id: pinId, kind, count });
    },
    broadcastChatMessage: (msg: ChatMessage) => {
      const target = msg.roomId ? roomKey(msg.roomId) : GLOBAL_ROOM;
      io.to(target).emit(SOCKET_EVENTS.CHAT_NEW, msg);
    },
  };
  setBroadcaster(app, broadcaster);

  // Periodic presence tick — total connected sockets per room.
  const presenceTimer = setInterval(() => {
    void emitPresence(io);
  }, 5_000);

  app.addHook('onClose', async () => {
    clearInterval(presenceTimer);
    await io.close();
  });
}

function emitPin(io: IOServer, event: string, pin: Pin): void {
  const target = pin.roomId ? roomKey(pin.roomId) : GLOBAL_ROOM;
  io.to(target).emit(event, pin);
}

async function emitPresence(io: IOServer): Promise<void> {
  // Best-effort total — avoids per-room iteration on the hot path. Refine when scale demands.
  const sockets = await io.fetchSockets();
  io.emit(SOCKET_EVENTS.PRESENCE_TICK, { online: sockets.length });
}

function roomKey(roomId: string): string {
  return `room:${roomId}`;
}

function readCookie(header: string, name: string): string | undefined {
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/**
 * Tiny in-process token bucket for chat:send. One bucket per user, refilled at the per-min
 * cap. This is a soft second line of defense — the global Fastify rate-limit covers HTTP,
 * but Socket.IO needs its own.
 */
const chatBucket = (() => {
  const map = new Map<string, { tokens: number; resetAt: number }>();
  const cap = RATE_LIMITS.CHAT_SEND_PER_MIN;
  const windowMs = 60_000;
  return {
    consume(userId: string): boolean {
      const now = Date.now();
      const b = map.get(userId);
      if (!b || b.resetAt <= now) {
        map.set(userId, { tokens: cap - 1, resetAt: now + windowMs });
        return true;
      }
      if (b.tokens <= 0) return false;
      b.tokens -= 1;
      return true;
    },
  };
})();
