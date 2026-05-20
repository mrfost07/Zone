import { z } from 'zod';
import { PinSchema, type Pin, type BoundingBox } from '@zone/shared';

/**
 * Typed API client.
 *
 * Design notes:
 * - Single source of truth for the API base URL (Vite env).
 * - All responses validated by Zod — the client refuses to consume malformed payloads,
 *   which catches API/contract drift early instead of letting it surface as runtime crashes.
 * - Cookies are sent on every request (`credentials: 'include'`) because session lives in
 *   an httpOnly cookie set by the API.
 * - Errors are normalized into `ApiError` so callers don't have to handle `Response.ok` etc.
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

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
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

  const json = (await res.json()) as unknown;
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    // Surface schema errors with context — this should never happen in production, but if it
    // does we want it loud rather than swallowed.
    throw new ApiError('Response failed schema validation', 200, parsed.error.flatten());
  }
  return parsed.data;
}

/** Response shape for `GET /api/pins`. */
const PinsListResponseSchema = z.object({
  pins: z.array(PinSchema),
  /** Optional opaque cursor for pagination — null when no more pages. */
  nextCursor: z.string().nullable().optional(),
});
export type PinsListResponse = z.infer<typeof PinsListResponseSchema>;

export interface ListPinsParams {
  bbox?: BoundingBox;
  roomId?: string | null;
  limit?: number;
  signal?: AbortSignal;
}

/**
 * Fetch a viewport of pins. Safe to call from any route — returns an empty list if the
 * pins endpoint is not yet implemented (404), so the homepage's live preview can render
 * gracefully today.
 */
export async function listPins(params: ListPinsParams = {}): Promise<Pin[]> {
  const query = new URLSearchParams();
  if (params.bbox) {
    query.set(
      'bbox',
      `${params.bbox.south},${params.bbox.west},${params.bbox.north},${params.bbox.east}`,
    );
  }
  if (params.roomId !== undefined && params.roomId !== null) {
    query.set('roomId', params.roomId);
  }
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
    if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
      // Endpoint not yet deployed — preview renders empty rather than blowing up.
      return [];
    }
    throw err;
  }
}

export const apiBaseUrl = API_URL;
