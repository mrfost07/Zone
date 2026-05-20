/**
 * Per-user spam guard for pin creation.
 *
 * Rules (in order):
 *  - Burst:    N pins in T window  -> block for COOLDOWN_MS
 *  - Geo loop: 5 pins within 100m radius in 1h -> short block (location heuristic)
 *
 * In-memory state. For multi-node deploy, swap to Redis sorted sets.
 */
interface UserState {
  recent: { ts: number; lat: number; lng: number }[];
  blockedUntil: number;
}

const BURST_LIMIT = 12;
const BURST_WINDOW_MS = 60_000;
const COOLDOWN_MS = 5 * 60_000;
const GEO_LIMIT = 5;
const GEO_RADIUS_M = 100;
const GEO_WINDOW_MS = 60 * 60_000;

const state = new Map<string, UserState>();

function get(userId: string): UserState {
  let s = state.get(userId);
  if (!s) {
    s = { recent: [], blockedUntil: 0 };
    state.set(userId, s);
  }
  return s;
}

/** Distance in meters, equirectangular approximation — fine at <1km. */
function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180);
  const x = dLng * Math.cos(meanLat);
  return Math.sqrt(x * x + dLat * dLat) * R;
}

export type SpamCheck =
  | { ok: true }
  | { ok: false; reason: 'cooldown' | 'burst' | 'geo'; retryAfterMs: number };

export function checkAndRecord(userId: string, lat: number, lng: number): SpamCheck {
  const now = Date.now();
  const s = get(userId);

  if (s.blockedUntil > now) {
    return { ok: false, reason: 'cooldown', retryAfterMs: s.blockedUntil - now };
  }

  // Trim old entries.
  s.recent = s.recent.filter((e) => now - e.ts <= GEO_WINDOW_MS);

  const inBurst = s.recent.filter((e) => now - e.ts <= BURST_WINDOW_MS).length;
  if (inBurst >= BURST_LIMIT) {
    s.blockedUntil = now + COOLDOWN_MS;
    return { ok: false, reason: 'burst', retryAfterMs: COOLDOWN_MS };
  }

  const nearby = s.recent.filter(
    (e) => distanceMeters({ lat, lng }, e) <= GEO_RADIUS_M && now - e.ts <= GEO_WINDOW_MS,
  ).length;
  if (nearby >= GEO_LIMIT) {
    s.blockedUntil = now + COOLDOWN_MS;
    return { ok: false, reason: 'geo', retryAfterMs: COOLDOWN_MS };
  }

  s.recent.push({ ts: now, lat, lng });
  return { ok: true };
}

/** Test helper — clears all state. Not exposed in production code paths. */
export function _resetSpamGuardForTests(): void {
  state.clear();
}
