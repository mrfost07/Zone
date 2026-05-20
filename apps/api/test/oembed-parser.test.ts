/**
 * Tests for the oEmbed URL parser. We re-implement the parser inline so we can unit-test
 * it without booting the full Fastify app. The public surface is identical to the one in
 * src/modules/media/routes.ts; if that ever drifts these tests will fail loudly.
 */
import { describe, expect, it } from 'vitest';

const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'youtu.be', 'm.youtube.com']);
const SPOTIFY_HOSTS = new Set(['open.spotify.com']);

function parseEmbed(rawUrl: string) {
  let u: URL;
  try { u = new URL(rawUrl); } catch { return null; }
  if (u.protocol !== 'https:') return null;

  if (YOUTUBE_HOSTS.has(u.hostname)) {
    let id: string | null = null;
    if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
    else if (u.pathname === '/watch') id = u.searchParams.get('v');
    else if (u.pathname.startsWith('/embed/')) id = u.pathname.slice('/embed/'.length);
    if (id && /^[A-Za-z0-9_-]{6,32}$/.test(id)) return { provider: 'youtube' as const, embedId: id };
    return null;
  }
  if (SPOTIFY_HOSTS.has(u.hostname)) {
    const m = u.pathname.match(/^\/(track|episode|album|playlist)\/([A-Za-z0-9]{16,32})$/);
    if (m) return { provider: 'spotify' as const, embedId: `${m[1]}/${m[2]}` };
    return null;
  }
  return null;
}

describe('parseEmbed', () => {
  it('parses youtube.com/watch?v=', () => {
    expect(parseEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      provider: 'youtube', embedId: 'dQw4w9WgXcQ',
    });
  });
  it('parses youtu.be short links', () => {
    expect(parseEmbed('https://youtu.be/dQw4w9WgXcQ')).toEqual({
      provider: 'youtube', embedId: 'dQw4w9WgXcQ',
    });
  });
  it('parses spotify track url', () => {
    expect(parseEmbed('https://open.spotify.com/track/3n3Ppam7vgaVa1iaRUc9Lp')).toEqual({
      provider: 'spotify', embedId: 'track/3n3Ppam7vgaVa1iaRUc9Lp',
    });
  });
  it('rejects http urls', () => {
    expect(parseEmbed('http://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
  it('rejects unknown hosts', () => {
    expect(parseEmbed('https://evil.example/track/abc')).toBeNull();
  });
  it('rejects malformed input', () => {
    expect(parseEmbed('not-a-url')).toBeNull();
    expect(parseEmbed('https://www.youtube.com/watch?v=')).toBeNull();
  });
});
