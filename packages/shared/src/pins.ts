import { z } from 'zod';
import { GEO, LIMITS, PIN_TYPES } from './constants.js';

/**
 * Geographic coordinates. Always WGS84.
 * lat: -90..90, lng: -180..180.
 */
export const CoordinatesSchema = z.object({
  lat: z.number().finite().min(GEO.LAT_MIN).max(GEO.LAT_MAX),
  lng: z.number().finite().min(GEO.LNG_MIN).max(GEO.LNG_MAX),
});
export type Coordinates = z.infer<typeof CoordinatesSchema>;

/**
 * Bounding box for viewport queries.
 */
export const BoundingBoxSchema = z
  .object({
    south: z.number().finite().min(GEO.LAT_MIN).max(GEO.LAT_MAX),
    west: z.number().finite().min(GEO.LNG_MIN).max(GEO.LNG_MAX),
    north: z.number().finite().min(GEO.LAT_MIN).max(GEO.LAT_MAX),
    east: z.number().finite().min(GEO.LNG_MIN).max(GEO.LNG_MAX),
  })
  .refine((b) => b.south <= b.north, { message: 'south must be <= north' });
export type BoundingBox = z.infer<typeof BoundingBoxSchema>;

/**
 * Pin payloads — discriminated by `type`.
 * Note: payloads contain *user-supplied* content. The API sanitizes text fields server-side
 * (DOMPurify) before persistence; clients must also sanitize on render.
 */
export const NotePayloadSchema = z.object({
  type: z.literal('NOTE'),
  text: z.string().trim().min(1).max(LIMITS.NOTE_TEXT_MAX),
});

export const SongPayloadSchema = z.object({
  type: z.literal('SONG'),
  provider: z.enum(['spotify', 'youtube']),
  embedId: z.string().trim().min(1).max(128),
  title: z.string().trim().max(200).optional(),
});

export const GifPayloadSchema = z.object({
  type: z.literal('GIF'),
  giphyId: z.string().trim().min(1).max(64),
  mp4Url: z.string().url().max(500),
  width: z.number().int().positive().max(4096),
  height: z.number().int().positive().max(4096),
});

export const EmojiPayloadSchema = z.object({
  type: z.literal('EMOJI'),
  // Emoji can be multi-codepoint; cap by char length defensively.
  char: z.string().min(1).max(LIMITS.EMOJI_MAX),
});

export const PinPayloadSchema = z.discriminatedUnion('type', [
  NotePayloadSchema,
  SongPayloadSchema,
  GifPayloadSchema,
  EmojiPayloadSchema,
]);
export type PinPayload = z.infer<typeof PinPayloadSchema>;

/**
 * Wire format for a Pin (server -> client).
 */
export const PinSchema = z.object({
  id: z.string().min(1),
  type: z.enum(PIN_TYPES),
  lat: CoordinatesSchema.shape.lat,
  lng: CoordinatesSchema.shape.lng,
  payload: PinPayloadSchema,
  authorId: z.string().min(1),
  authorHandle: z.string().min(1).max(LIMITS.HANDLE_MAX),
  roomId: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Pin = z.infer<typeof PinSchema>;

/**
 * Create-pin request body.
 */
export const CreatePinInputSchema = z
  .object({
    lat: CoordinatesSchema.shape.lat,
    lng: CoordinatesSchema.shape.lng,
    payload: PinPayloadSchema,
    roomId: z.string().min(1).max(64).nullable().optional(),
  })
  .strict();
export type CreatePinInput = z.infer<typeof CreatePinInputSchema>;

/**
 * Pin viewport query.
 */
export const PinQuerySchema = z
  .object({
    bbox: BoundingBoxSchema.optional(),
    roomId: z.string().min(1).max(64).nullable().optional(),
    type: z.enum(PIN_TYPES).optional(),
    limit: z
      .number()
      .int()
      .positive()
      .max(LIMITS.PIN_QUERY_LIMIT_MAX)
      .default(LIMITS.PIN_QUERY_LIMIT_DEFAULT),
    cursor: z.string().optional(),
  })
  .strict();
export type PinQuery = z.infer<typeof PinQuerySchema>;
