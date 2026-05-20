import { z } from 'zod';
import {
  ChatMessageSchema,
  CreatePinInputSchema,
  PinSchema,
  SessionSchema,
  type BoundingBox,
  type ChatMessage,
  type CreatePinInput,
  type Pin,
  type Session,
} from '@zone/shared';

/**
 * Typed API client.
 *
 * Discipline:
 *  - Single source of truth for the API base URL (Vite env).
 *  - Every response is parsed by a Zod schema at the boundary; the rest of the app sees
 *    fully-typed values or a thrown `ApiError`.
 *  - Cookies are sent on every request (`credentials: 'include'`) — session lives in an
 *    httpOnly cookie set by the API.
 *  - The client is *fetch only* — no socket logic here. See `lib/socket.ts`.
 */

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions<TBody = unknown> {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: TBody;
  signal?: AbortSignal;
}

async function request<T>(
  path: string,
  schema: z.ZodSchema<T>,
  opts: RequestOptions = {},
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: opts.method ?? 'GET',
    credentials: 'include',
    headers: opts.body ? { 'content-type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });

  if (!res.ok) {
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      // ignore parse failure on error responses
    }
    throw new ApiError(`Request failed: ${res.status}`, res.status, body);
  }

  if (res.status === 204) return undefined as T;

  const json = (await res.json()) as unknown;
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError('Response failed schema validation', 200, parsed.error.flatten());
  }
  return parsed.data;
}

/* -------------------------------------------------------------------------- */
/*  Auth                                                                       */
/* -------------------------------------------------------------------------- */

export const auth = {
  anonymous: () =>
    request('/api/auth/anonymous', SessionSchema, { method: 'POST' }),
  me: () => request('/api/auth/me', SessionSchema),
  logout: () =>
    request('/api/auth/logout', z.object({ ok: z.boolean() }), { method: 'POST' }),
  upgrade: (email: string, password: string) =>
    request('/api/auth/upgrade', SessionSchema, {
      method: 'POST',
      body: { email, password },
    }),
  login: (email: string, password: string) =>
    request('/api/auth/login', SessionSchema, {
      method: 'POST',
      body: { email, password },
    }),
};

/* -------------------------------------------------------------------------- */
/*  Pins                                                                       */
/* -------------------------------------------------------------------------- */

const PinsListResponseSchema = z.object({
  pins: z.array(PinSchema),
  nextCursor: z.string().nullable().optional(),
});

export interface ListPinsParams {
  bbox?: BoundingBox;
  roomId?: string | null;
  limit?: number;
  signal?: AbortSignal;
}

export const pins = {
  async list(params: ListPinsParams = {}): Promise<Pin[]> {
    const query = new URLSearchParams();
    if (params.bbox) {
      query.set(
        'bbox',
        `${params.bbox.south},${params.bbox.west},${params.bbox.north},${params.bbox.east}`,
      );
    }
    if (params.roomId !== undefined && params.roomId !== null) query.set('roomId', params.roomId);
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    try {
      const res = await request(
        `/api/pins${qs ? `?${qs}` : ''}`,
        PinsListResponseSchema,
        { signal: params.signal },
      );
      return res.pins;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) return [];
      throw err;
    }
  },

  create(input: CreatePinInput, captcha?: { challenge: string; nonce: string }): Promise<Pin> {
    // Validate before sending — fail fast in the client too.
    CreatePinInputSchema.parse(input);
    return request('/api/pins', PinSchema, {
      method: 'POST',
      body: captcha ? { ...input, captcha } : input,
    });
  },

  remove(id: string): Promise<{ ok: boolean }> {
    return request(`/api/pins/${encodeURIComponent(id)}`, z.object({ ok: z.boolean() }), {
      method: 'DELETE',
    });
  },

  updateNote(id: string, text: string): Promise<Pin> {
    return request(`/api/pins/${encodeURIComponent(id)}`, PinSchema, {
      method: 'PATCH',
      body: { text },
    });
  },

  react(id: string, kind: string) {
    return request(
      `/api/pins/${encodeURIComponent(id)}/react`,
      z.object({ id: z.string(), kind: z.string(), count: z.number().int().nonnegative() }),
      { method: 'POST', body: { kind } },
    );
  },

  report(id: string, reason: string) {
    return request(
      `/api/pins/${encodeURIComponent(id)}/report`,
      z.object({ ok: z.boolean() }),
      { method: 'POST', body: { reason } },
    );
  },
};

/* -------------------------------------------------------------------------- */
/*  Chat                                                                       */
/* -------------------------------------------------------------------------- */

const ChatHistorySchema = z.object({ messages: z.array(ChatMessageSchema) });

export const chat = {
  async history(roomId: string | null = null, limit = 50): Promise<ChatMessage[]> {
    const q = new URLSearchParams();
    if (roomId) q.set('roomId', roomId);
    q.set('limit', String(limit));
    try {
      const res = await request(`/api/chat/history?${q.toString()}`, ChatHistorySchema);
      return res.messages;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) return [];
      throw err;
    }
  },
};

/* -------------------------------------------------------------------------- */
/*  Rooms                                                                      */
/* -------------------------------------------------------------------------- */

const RoomSchema = z.object({
  id: z.string(),
  slug: z.string(),
  isPublic: z.boolean(),
  ownerId: z.string(),
  createdAt: z.string().datetime(),
});
export type Room = z.infer<typeof RoomSchema>;

export const rooms = {
  create(slug: string, isPublic = false): Promise<Room> {
    return request('/api/rooms', RoomSchema, { method: 'POST', body: { slug, isPublic } });
  },
  get(slug: string): Promise<Room> {
    return request(`/api/rooms/${encodeURIComponent(slug)}`, RoomSchema);
  },
};

/* -------------------------------------------------------------------------- */
/*  Media                                                                      */
/* -------------------------------------------------------------------------- */

const GiphyHitsSchema = z.object({
  hits: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      width: z.number(),
      height: z.number(),
      mp4Url: z.string().url(),
      previewUrl: z.string().url(),
    }),
  ),
});
export type GiphyHit = z.infer<typeof GiphyHitsSchema>['hits'][number];

const OEmbedSchema = z.object({
  provider: z.enum(['youtube', 'spotify']),
  embedId: z.string(),
});

export const media = {
  giphy(q: string, limit = 18): Promise<GiphyHit[]> {
    const qs = new URLSearchParams({ q, limit: String(limit) }).toString();
    return request(`/api/media/giphy?${qs}`, GiphyHitsSchema).then((r) => r.hits);
  },
  oembed(url: string): Promise<{ provider: 'youtube' | 'spotify'; embedId: string }> {
    return request(`/api/media/oembed?url=${encodeURIComponent(url)}`, OEmbedSchema);
  },
};

/* -------------------------------------------------------------------------- */
/*  Moderation                                                                 */
/* -------------------------------------------------------------------------- */

import { QueueResponseSchema, type QueueItem } from '@/features/moderation/types';

export const moderation = {
  queue(): Promise<QueueItem[]> {
    return request('/api/moderation/queue', QueueResponseSchema).then((r) => r.items);
  },
  hide(pinId: string) {
    return request(
      `/api/moderation/pins/${encodeURIComponent(pinId)}/hide`,
      z.object({ ok: z.boolean() }),
      { method: 'POST' },
    );
  },
  restore(pinId: string) {
    return request(
      `/api/moderation/pins/${encodeURIComponent(pinId)}/restore`,
      z.object({ ok: z.boolean() }),
      { method: 'POST' },
    );
  },
};

/* -------------------------------------------------------------------------- */
/*  Re-exports                                                                 */
/* -------------------------------------------------------------------------- */

export type { Session, Pin, ChatMessage };
export const apiBaseUrl = API_URL;

// Backward-compat for the live preview map shipped in PR #2.
export const listPins = pins.list;
