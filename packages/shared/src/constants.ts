/**
 * Constants shared between web and api.
 * Numeric limits live here so client-side validation matches server-side validation exactly.
 */

export const PIN_TYPES = ['NOTE', 'SONG', 'GIF', 'EMOJI'] as const;
export type PinType = (typeof PIN_TYPES)[number];

export const LIMITS = {
  NOTE_TEXT_MAX: 500,
  CHAT_BODY_MAX: 500,
  HANDLE_MAX: 24,
  HANDLE_MIN: 3,
  EMOJI_MAX: 8,
  ROOM_SLUG_MAX: 48,
  PIN_QUERY_LIMIT_MAX: 500,
  PIN_QUERY_LIMIT_DEFAULT: 200,
} as const;

export const RATE_LIMITS = {
  PIN_CREATE_PER_MIN: 10,
  CHAT_SEND_PER_MIN: 30,
  GENERAL_PER_MIN: 60,
} as const;

export const GEO = {
  LAT_MIN: -90,
  LAT_MAX: 90,
  LNG_MIN: -180,
  LNG_MAX: 180,
} as const;

export const SOCKET_EVENTS = {
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  PIN_NEW: 'pin:new',
  PIN_UPDATE: 'pin:update',
  PIN_DELETE: 'pin:delete',
  PIN_REACTION: 'pin:reaction',
  CHAT_SEND: 'chat:send',
  CHAT_NEW: 'chat:new',
  PRESENCE_TICK: 'presence:tick',
} as const;
