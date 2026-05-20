import type { CreatePinInput, Pin, PinPayload } from '@zone/shared';
import { sanitizeText } from '../../lib/sanitize.js';
import type { PinRepository } from './repo.js';
import type { Broadcaster } from '../../lib/broadcaster.js';

/**
 * PinService — orchestrates pin creation, sanitization, and realtime broadcast.
 *
 * Sanitization rules (server-authoritative):
 *  - NOTE.text     : strip all HTML, collapse whitespace
 *  - SONG.title    : same
 *  - SONG.embedId  : tightly validated by Zod already (max 128 chars). Not HTML-renderable.
 *  - GIF.mp4Url    : URL-validated by Zod. We additionally reject anything not on the
 *                    Giphy media domain to prevent SSRF/redirect abuse.
 *  - EMOJI.char    : strip HTML, cap to 8 chars (already enforced by Zod).
 */
export class PinService {
  constructor(
    private readonly repo: PinRepository,
    private readonly broadcaster: Broadcaster,
  ) {}

  async create(authorId: string, input: CreatePinInput): Promise<Pin> {
    const payload = this.sanitizePayload(input.payload);
    const pin = await this.repo.create({
      authorId,
      type: payload.type,
      lat: input.lat,
      lng: input.lng,
      payload,
      roomId: input.roomId ?? null,
    });
    this.broadcaster.broadcastPinNew(pin);
    return pin;
  }

  async deleteOwn(pinId: string, requesterId: string): Promise<boolean> {
    const ok = await this.repo.softDelete(pinId, requesterId);
    if (ok) this.broadcaster.broadcastPinDelete(pinId);
    return ok;
  }

  async updateNote(pinId: string, requesterId: string, text: string): Promise<Pin | null> {
    const clean = sanitizeText(text);
    if (clean.length === 0) return null;
    const updated = await this.repo.updateNoteText(pinId, requesterId, clean);
    if (updated) this.broadcaster.broadcastPinUpdate(updated);
    return updated;
  }

  private sanitizePayload(p: PinPayload): PinPayload {
    switch (p.type) {
      case 'NOTE':
        return { type: 'NOTE', text: sanitizeText(p.text) };
      case 'SONG':
        return {
          type: 'SONG',
          provider: p.provider,
          embedId: p.embedId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128),
          title: p.title ? sanitizeText(p.title).slice(0, 200) : undefined,
        };
      case 'GIF':
        if (!isAllowedGifHost(p.mp4Url)) {
          throw new PinValidationError('GIF url must be hosted on giphy.com');
        }
        return p;
      case 'EMOJI':
        return { type: 'EMOJI', char: sanitizeText(p.char).slice(0, 8) };
    }
  }
}

const ALLOWED_GIF_HOSTS = new Set(['media.giphy.com', 'i.giphy.com', 'media0.giphy.com', 'media1.giphy.com', 'media2.giphy.com', 'media3.giphy.com', 'media4.giphy.com']);

function isAllowedGifHost(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ALLOWED_GIF_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

export class PinValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PinValidationError';
  }
}
