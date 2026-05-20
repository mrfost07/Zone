import type { PrismaClient, User } from '@prisma/client';
import { generateAnonHandle } from '../../lib/handles.js';

/**
 * User repository.
 * Owns all access to the `User` table. Routes never call Prisma directly — they go through
 * a repo so the data layer can be swapped (or mocked in tests) without rewriting handlers.
 */
export class UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Create a fresh anonymous user. Retries handle generation on the rare collision.
   */
  async createAnonymous(): Promise<User> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const handle = generateAnonHandle();
      try {
        return await this.prisma.user.create({ data: { handle } });
      } catch (err) {
        // P2002 = unique-constraint violation. Try a different handle.
        if (isUniqueViolation(err) && attempt < 4) continue;
        throw err;
      }
    }
    throw new Error('Could not allocate a unique anonymous handle after 5 attempts');
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /** Attach email + password to an existing anonymous user. */
  async upgradeToAccount(userId: string, email: string, passwordHash: string): Promise<User> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { email, passwordHash },
    });
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 'P2002'
  );
}
