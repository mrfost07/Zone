import { describe, expect, it } from 'vitest';
import { SendChatInputSchema, ChatMessageSchema } from './chat.js';
import { LIMITS } from './constants.js';

describe('SendChatInputSchema', () => {
  it('accepts a valid body', () => {
    const r = SendChatInputSchema.safeParse({ body: 'hello' });
    expect(r.success).toBe(true);
  });
  it('trims whitespace before validating length', () => {
    const r = SendChatInputSchema.safeParse({ body: '   hi   ' });
    expect(r.success).toBe(true);
  });
  it('rejects empty body after trim', () => {
    const r = SendChatInputSchema.safeParse({ body: '   ' });
    expect(r.success).toBe(false);
  });
  it('rejects body over CHAT_BODY_MAX', () => {
    const r = SendChatInputSchema.safeParse({ body: 'x'.repeat(LIMITS.CHAT_BODY_MAX + 1) });
    expect(r.success).toBe(false);
  });
  it('rejects unknown extra keys (strict)', () => {
    const r = SendChatInputSchema.safeParse({ body: 'hi', extra: true });
    expect(r.success).toBe(false);
  });
});

describe('ChatMessageSchema', () => {
  it('requires datetime createdAt', () => {
    const r = ChatMessageSchema.safeParse({
      id: 'm1',
      roomId: null,
      authorId: 'u1',
      authorHandle: 'amber-traveler-ab12',
      body: 'hello',
      createdAt: 'not-a-date',
    });
    expect(r.success).toBe(false);
  });
});
