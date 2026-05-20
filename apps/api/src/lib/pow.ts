import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Proof-of-Work captcha.
 *
 * Why PoW: we want spam friction without third-party trackers (hCaptcha/reCAPTCHA both
 * collect telemetry and add a network dependency). PoW costs the client a small number of
 * SHA-256 hashes and is verified server-side in O(1).
 *
 * Mechanism:
 *  - Server issues a random `challenge` (16 bytes hex) bound to a TTL window.
 *  - Client must find a `nonce` such that SHA256(challenge || nonce) starts with N hex
 *    zeros (difficulty). Difficulty 4 ≈ 65k hashes ≈ <100ms on a phone.
 *  - Server verifies in one hash. The challenge is single-use (consumed on first use).
 *
 * Storage is in-memory; for multi-node deploys this should be replaced with Redis.
 */

interface Issued {
  expiresAt: number;
  used: boolean;
}

const TTL_MS = 5 * 60 * 1000;
const DEFAULT_DIFFICULTY = 4;
const MAX_LIVE = 10_000;
const issued = new Map<string, Issued>();

function gc(now: number): void {
  if (issued.size < MAX_LIVE) return;
  for (const [k, v] of issued) if (v.expiresAt < now) issued.delete(k);
}

export interface PowChallenge {
  challenge: string;
  difficulty: number;
  expiresAt: number;
}

export function issueChallenge(difficulty: number = DEFAULT_DIFFICULTY): PowChallenge {
  const now = Date.now();
  gc(now);
  const challenge = randomBytes(16).toString('hex');
  const expiresAt = now + TTL_MS;
  issued.set(challenge, { expiresAt, used: false });
  return { challenge, difficulty, expiresAt };
}

export interface VerifyArgs {
  challenge: string;
  nonce: string;
  difficulty?: number;
}

/**
 * Verify a PoW solution. Returns true exactly once per issued challenge.
 * Performs a timing-safe length check on inputs to avoid trivial CPU exhaustion.
 */
export function verifyChallenge({
  challenge,
  nonce,
  difficulty = DEFAULT_DIFFICULTY,
}: VerifyArgs): boolean {
  if (typeof challenge !== 'string' || typeof nonce !== 'string') return false;
  if (challenge.length !== 32) return false;
  if (nonce.length === 0 || nonce.length > 64) return false;

  const record = issued.get(challenge);
  if (!record) return false;
  if (record.used) return false;
  if (record.expiresAt < Date.now()) {
    issued.delete(challenge);
    return false;
  }

  const digest = createHash('sha256').update(challenge).update(nonce).digest('hex');
  const required = '0'.repeat(Math.max(1, Math.min(8, difficulty)));
  // Length-aware comparison (constant-ish time on the prefix).
  const a = Buffer.from(digest.slice(0, required.length));
  const b = Buffer.from(required);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  record.used = true;
  return true;
}
