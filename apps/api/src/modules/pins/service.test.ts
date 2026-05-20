import { describe, expect, it, vi } from 'vitest';
import type { PinPayload } from '@zone/shared';
import { PinService, PinValidationError } from './service.js';
import { NOOP_BROADCASTER } from '../../lib/broadcaster.js';
import type { PinRepository } from './repo.js';

type CreateArgs = {
  authorId: string;
  type: PinPayload['type'];
  lat: number;
  lng: number;
  payload: PinPayload;
  roomId: string | null;
};

/** Minimal repo double — only the methods PinService touches. */
function makeRepoSpy() {
  const spy = vi.fn(async (args: CreateArgs) => ({
    id: 'pin_test',
    type: args.type,
    lat: args.lat,
    lng: args.lng,
    payload: args.payload,
    authorId: args.authorId,
    authorHandle: 'h',
    roomId: args.roomId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  const repo = {
    create: spy,
    softDelete: vi.fn(async () => true),
    updateNoteText: vi.fn(),
    findById: vi.fn(),
    list: vi.fn(),
  } as unknown as PinRepository;
  return { repo, spy };
}

describe('PinService.create', () => {
  it('strips HTML from NOTE.text', async () => {
    const { repo, spy } = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await svc.create('u1', {
      lat: 0,
      lng: 0,
      payload: { type: 'NOTE', text: '<b>hi</b> <script>x</script>' },
    });
    const call = spy.mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.[0]?.payload).toEqual({ type: 'NOTE', text: 'hi' });
  });

  it('rejects non-Giphy GIF mp4 urls (SSRF defense)', async () => {
    const { repo } = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await expect(
      svc.create('u1', {
        lat: 0,
        lng: 0,
        payload: {
          type: 'GIF',
          giphyId: 'abc',
          mp4Url: 'https://evil.example/x.mp4',
          width: 10,
          height: 10,
        },
      }),
    ).rejects.toBeInstanceOf(PinValidationError);
  });

  it('accepts a valid Giphy CDN url', async () => {
    const { repo } = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await expect(
      svc.create('u1', {
        lat: 0,
        lng: 0,
        payload: {
          type: 'GIF',
          giphyId: 'abc',
          mp4Url: 'https://media.giphy.com/x.mp4',
          width: 10,
          height: 10,
        },
      }),
    ).resolves.toBeDefined();
  });
});
