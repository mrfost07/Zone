import { z } from 'zod';

/**
 * Moderation queue wire format. Mirrors the server response in
 * `apps/api/src/modules/moderation/routes.ts`.
 */
export const QueueItemSchema = z.object({
  pinId: z.string(),
  reportCount: z.number().int().nonnegative(),
  firstReportAt: z.string().datetime(),
  lastReason: z.string(),
  authorHandle: z.string(),
  pinCreatedAt: z.string().datetime(),
});
export type QueueItem = z.infer<typeof QueueItemSchema>;

export const QueueResponseSchema = z.object({ items: z.array(QueueItemSchema) });
