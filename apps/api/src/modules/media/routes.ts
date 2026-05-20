import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { env } from '../../lib/env.js';

/**
 * Media proxy module.
 *
 * Why proxy:
 *  - Keeps the Giphy API key server-side. The client only sees pre-signed Giphy CDN URLs.
 *  - Validates inbound queries (length, charset) so we don't ship arbitrary user input to a
 *    third-party API.
 *  - Validates outbound URLs against a strict host allowlist before returning them, so a
 *    compromised upstream cannot trick clients into rendering attacker-controlled domains.
 *
 * Endpoints:
 *  - GET /api/media/giphy?q=...   : search top GIFs by query (rate-limited)
 *  - GET /api/media/oembed?url=...: resolve YouTube / Spotify embed metadata
 */

const GIPHY_API = 'https://api.giphy.com/v1/gifs/search';
const GIPHY_HOSTS = new Set([
  'media.giphy.com', 'i.giphy.com',
  'media0.giphy.com', 'media1.giphy.com', 'media2.giphy.com',
  'media3.giphy.com', 'media4.giphy.com',
]);

const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'youtu.be', 'm.youtube.com']);
const SPOTIFY_HOSTS = new Set(['open.spotify.com']);

interface GiphyHit {
  id: string;
  title: string;
  width: number;
  height: number;
  mp4Url: string;
  previewUrl: string;
}

const GiphyResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      images: z.object({
        fixed_height: z.object({
          mp4: z.string().url(),
          url: z.string().url(),
          width: z.string(),
          height: z.string(),
        }),
      }),
    }),
  ),
});

export async function mediaRoutes(app: FastifyInstance): Promise<void> {
  // ---- GET /api/media/giphy ---------------------------------------------
  app.get(
    '/api/media/giphy',
    {
      preHandler: app.requireSession,
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const q = z
        .object({
          q: z.string().trim().min(1).max(64).regex(/^[\w\s\-.,!?']+$/, 'invalid characters'),
          limit: z
            .string()
            .optional()
            .transform((s) => (s ? Number.parseInt(s, 10) : 18))
            .pipe(z.number().int().min(1).max(24)),
        })
        .safeParse(req.query);
      if (!q.success) return reply.badRequest('invalid giphy query');
      if (!env.GIPHY_API_KEY) return reply.serviceUnavailable('giphy not configured');

      const url = new URL(GIPHY_API);
      url.searchParams.set('api_key', env.GIPHY_API_KEY);
      url.searchParams.set('q', q.data.q);
      url.searchParams.set('limit', String(q.data.limit));
      url.searchParams.set('rating', 'pg-13');
      url.searchParams.set('lang', 'en');

      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 5_000);
      try {
        const res = await fetch(url, { signal: ac.signal });
        if (!res.ok) return reply.badGateway('giphy upstream error');
        const json: unknown = await res.json();
        const parsed = GiphyResponseSchema.safeParse(json);
        if (!parsed.success) return reply.badGateway('giphy response malformed');

        const hits: GiphyHit[] = [];
        for (const item of parsed.data.data) {
          const fh = item.images.fixed_height;
          if (!isAllowed(fh.mp4, GIPHY_HOSTS) || !isAllowed(fh.url, GIPHY_HOSTS)) continue;
          hits.push({
            id: item.id,
            title: item.title.slice(0, 200),
            width: Number.parseInt(fh.width, 10) || 0,
            height: Number.parseInt(fh.height, 10) || 0,
            mp4Url: fh.mp4,
            previewUrl: fh.url,
          });
        }
        return { hits };
      } catch (err) {
        app.log.warn({ err }, 'giphy fetch failed');
        return reply.badGateway('giphy unavailable');
      } finally {
        clearTimeout(timer);
      }
    },
  );

  // ---- GET /api/media/oembed --------------------------------------------
  app.get(
    '/api/media/oembed',
    {
      preHandler: app.requireSession,
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const q = z
        .object({ url: z.string().url().max(500) })
        .safeParse(req.query);
      if (!q.success) return reply.badRequest('invalid url');

      const parsed = parseEmbed(q.data.url);
      if (!parsed) return reply.badRequest('unsupported provider');
      return parsed;
    },
  );
}

function isAllowed(rawUrl: string, hosts: Set<string>): boolean {
  try {
    const u = new URL(rawUrl);
    return u.protocol === 'https:' && hosts.has(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Parse a YouTube or Spotify URL into a stable `{ provider, embedId }` pair.
 * We do NOT call any oEmbed endpoint — we extract the canonical id locally to avoid
 * depending on a third-party endpoint and to prevent SSRF entirely.
 *
 * Supported:
 *   YouTube : https://www.youtube.com/watch?v=ID
 *             https://youtu.be/ID
 *             https://www.youtube.com/embed/ID
 *   Spotify : https://open.spotify.com/track/ID
 *             https://open.spotify.com/episode/ID
 *             https://open.spotify.com/album/ID
 */
function parseEmbed(rawUrl: string): { provider: 'youtube' | 'spotify'; embedId: string } | null {
  let u: URL;
  try { u = new URL(rawUrl); } catch { return null; }
  if (u.protocol !== 'https:') return null;

  if (YOUTUBE_HOSTS.has(u.hostname)) {
    let id: string | null = null;
    if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
    else if (u.pathname === '/watch') id = u.searchParams.get('v');
    else if (u.pathname.startsWith('/embed/')) id = u.pathname.slice('/embed/'.length);
    if (id && /^[A-Za-z0-9_-]{6,32}$/.test(id)) return { provider: 'youtube', embedId: id };
    return null;
  }

  if (SPOTIFY_HOSTS.has(u.hostname)) {
    const m = u.pathname.match(/^\/(track|episode|album|playlist)\/([A-Za-z0-9]{16,32})$/);
    if (m) return { provider: 'spotify', embedId: `${m[1]}/${m[2]}` };
    return null;
  }

  return null;
}
