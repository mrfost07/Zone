import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { LIMITS } from '@zone/shared';
import { RoomRepository } from './repo.js';

/**
 * Room routes.
 *
 * - POST /api/rooms        : authenticated; creates a room owned by the requester.
 * - GET  /api/rooms/:slug  : public read; private rooms still readable to anyone with the
 *                            slug (acts like an unguessable share link). True invite-only
 *                            rooms can be added later via a member table.
 *
 * Slug rules: lower-case, alnum + dash, 3..ROOM_SLUG_MAX. Normalized server-side so users
 * cannot encode upper-case ambiguity into a slug.
 */
const SlugSchema = z
  .string()
  .min(3)
  .max(LIMITS.ROOM_SLUG_MAX)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'invalid slug');

const CreateRoomSchema = z
  .object({
    slug: SlugSchema,
    isPublic: z.boolean().default(false),
  })
  .strict();

export async function roomRoutes(app: FastifyInstance): Promise<void> {
  const repo = new RoomRepository(app.prisma);

  app.post('/api/rooms', { preHandler: app.requireSession }, async (req, reply) => {
    const parsed = CreateRoomSchema.safeParse(req.body);
    if (!parsed.success) return reply.badRequest('invalid room body');
    const slug = parsed.data.slug.toLowerCase();
    const existing = await repo.findBySlug(slug);
    if (existing) return reply.conflict('slug already taken');

    const room = await repo.create({
      slug,
      ownerId: req.session!.sub,
      isPublic: parsed.data.isPublic,
    });
    reply.code(201);
    return {
      id: room.id,
      slug: room.slug,
      isPublic: room.isPublic,
      ownerId: room.ownerId,
      createdAt: room.createdAt.toISOString(),
    };
  });

  app.get<{ Params: { slug: string } }>('/api/rooms/:slug', async (req, reply) => {
    const slug = SlugSchema.safeParse(req.params.slug);
    if (!slug.success) return reply.badRequest('invalid slug');
    const room = await repo.findBySlug(slug.data.toLowerCase());
    if (!room) return reply.notFound();
    return {
      id: room.id,
      slug: room.slug,
      isPublic: room.isPublic,
      ownerId: room.ownerId,
      createdAt: room.createdAt.toISOString(),
    };
  });
}
