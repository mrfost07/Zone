import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ChatRepository } from './repo.js';
import { ChatService } from './service.js';

/**
 * Chat HTTP routes — only history fetch lives on HTTP. Sends go through Socket.IO so the
 * server can fan out without a round-trip to the client.
 */
export async function chatRoutes(app: FastifyInstance): Promise<void> {
  const repo = new ChatRepository(app.prisma);
  const service = new ChatService(repo);

  app.get(
    '/api/chat/history',
    { preHandler: app.requireSession },
    async (req) => {
      const q = z
        .object({
          roomId: z.string().min(1).max(64).optional(),
          limit: z
            .string()
            .optional()
            .transform((s) => (s ? Number.parseInt(s, 10) : undefined))
            .pipe(z.number().int().positive().max(100).optional()),
        })
        .safeParse(req.query);
      const messages = await service.history(
        q.success ? (q.data.roomId ?? null) : null,
        q.success ? q.data.limit ?? 50 : 50,
      );
      return { messages };
    },
  );
}
