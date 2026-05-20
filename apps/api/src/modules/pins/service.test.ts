import { describe, expect, it, vi } from 'vitest';
import type { PinPayload } from '@zone/shared';
import { PinService, PinValidationError } from './service.js';
import { NOOP_BROADCASTER } from '../../lib/broadcaster.js';

/**
 * PinService tests focus on payload sanitization and SSRF defenses. Repo is mocked.
 */
function makeRepoSpy() {
  return {
    create: vi.fn(async (args: { type: string; payload: PinPayload }) => ({
      id: 'pin_test',
      type: args.type as 'NOTE',
      lat: 0, lng: 0,
      payload: args.payload,
      authorId: 'u1', authorHandle: 'h',
      roomId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })),
    softDelete: vi.fn(async () => true),
    updateNoteText: vi.fn(),
    findById: vi.fn(),
    list: vi.fn(),
  } as unknown as Parameters<typeof PinService>[0] extends never ? never : import('./repo.js').PinRepository;
}

describe('PinService.create', () => {
  it('strips HTML from NOTE.text', async () => {
    const repo = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await svc.create('u1', { lat: 0, lng: 0, payload: { type: 'NOTE', text: '<b>hi</b> <script>x</script>' } });
    const callArgs = (repo.create as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]![0] as { payload: PinPayload };
    expect(callArgs.payload).toEqual({ type: 'NOTE', text: 'hi' });
  });

  it('rejects non-Giphy GIF mp4 urls (SSRF defense)', async () => {
    const repo = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await expect(
      svc.create('u1', {
        lat: 0, lng: 0,
        payload: { type: 'GIF', giphyId: 'abc', mp4Url: 'https://evil.example/x.mp4', width: 10, height: 10 },
      }),
    ).rejects.toBeInstanceOf(PinValidationError);
  });

  it('accepts a valid Giphy CDN url', async () => {
    const repo = makeRepoSpy();
    const svc = new PinService(repo, NOOP_BROADCASTER);
    await expect(
      svc.create('u1', {
        lat: 0, lng: 0,
        payload: { type: 'GIF', giphyId: 'abc', mp4Url: 'https://media.giphy.com/x.mp4', width: 10, height: 10 },
      }),
    ).resolves.toBeDefined();
  });
});
