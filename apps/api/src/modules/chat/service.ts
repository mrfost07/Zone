import type { ChatMessage, SendChatInput } from '@zone/shared';
import { LIMITS } from '@zone/shared';
import { sanitizeText } from '../../lib/sanitize.js';
import type { ChatRepository } from './repo.js';

export class ChatService {
  constructor(private readonly repo: ChatRepository) {}

  /**
   * Send a chat message. The realtime plugin handles fan-out — this method only persists
   * and returns the canonical wire shape. We intentionally do NOT broadcast here so that
   * tests of the persistence path stay synchronous.
   */
  async send(args: { authorId: string; input: SendChatInput }): Promise<ChatMessage> {
    const body = sanitizeText(args.input.body);
    if (body.length === 0 || body.length > LIMITS.CHAT_BODY_MAX) {
      throw new ChatValidationError('message body invalid');
    }
    return this.repo.insert({
      authorId: args.authorId,
      body,
      roomId: args.input.roomId ?? null,
    });
  }

  history(roomId: string | null, limit = 50): Promise<ChatMessage[]> {
    return this.repo.listRecent(roomId, limit);
  }
}

export class ChatValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChatValidationError';
  }
}
