import type { PrismaClient, Room } from '@prisma/client';

/**
 * Room repository.
 * Slugs are user-chosen but normalized + length-capped before reaching here.
 */
export class RoomRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(args: { slug: string; ownerId: string; isPublic: boolean }): Promise<Room> {
    const id = `room_${cuid()}`;
    return this.prisma.room.create({
      data: { id, slug: args.slug, ownerId: args.ownerId, isPublic: args.isPublic },
    });
  }

  findBySlug(slug: string): Promise<Room | null> {
    return this.prisma.room.findUnique({ where: { slug } });
  }

  findById(id: string): Promise<Room | null> {
    return this.prisma.room.findUnique({ where: { id } });
  }
}

function cuid(): string {
  const ts = Date.now().toString(36);
  const rand = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 36).toString(36),
  ).join('');
  return `${ts}${rand}`;
}
