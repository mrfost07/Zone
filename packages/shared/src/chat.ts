import { z } from 'zod';
import { LIMITS } from './constants.js';

/**
 * Wire format for a chat message (server -> client).
 */
export const ChatMessageSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().nullable(),
  authorId: z.string().min(1),
  authorHandle: z.string().min(1).max(LIMITS.HANDLE_MAX),
  body: z.string().min(1).max(LIMITS.CHAT_BODY_MAX),
  createdAt: z.string().datetime(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

/**
 * Inbound chat send (client -> server).
 */
export const SendChatInputSchema = z
  .object({
    roomId: z.string().min(1).max(64).nullable().optional(),
    body: z.string().trim().min(1).max(LIMITS.CHAT_BODY_MAX),
  })
  .strict();
export type SendChatInput = z.infer<typeof SendChatInputSchema>;
