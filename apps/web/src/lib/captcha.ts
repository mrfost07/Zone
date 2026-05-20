/**
 * Client-side proof-of-work captcha solver.
 *
 * Mirror of `apps/api/src/lib/pow.ts`. We fetch a challenge, then iterate nonces until
 * SHA-256(challenge || nonce) starts with `difficulty` hex zeros. Difficulty 4 -> ~65k
 * hashes -> sub-100ms on a modern phone.
 *
 * The work is done synchronously on the main thread because (a) it's brief and (b) Web
 * Workers add complexity we don't yet need. If we ever raise difficulty meaningfully,
 * move this into a Worker so the UI stays responsive.
 */
import { z } from 'zod';

const ChallengeSchema = z.object({
  challenge: z.string().length(32),
  difficulty: z.number().int().min(1).max(8),
  expiresAt: z.number(),
});
export type Challenge = z.infer<typeof ChallengeSchema>;

export interface CaptchaSolution {
  challenge: string;
  nonce: string;
}

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export async function fetchChallenge(): Promise<Challenge> {
  const res = await fetch(`${API_URL}/api/captcha/challenge`, { credentials: 'include' });
  if (!res.ok) throw new Error(`captcha challenge failed: ${res.status}`);
  return ChallengeSchema.parse(await res.json());
}

export async function solveChallenge(c: Challenge, signal?: AbortSignal): Promise<CaptchaSolution> {
  const target = '0'.repeat(c.difficulty);
  const enc = new TextEncoder();
  let nonce = 0;
  // Hard cap so we never spin forever if difficulty is misconfigured.
  const MAX_TRIES = 5_000_000;
  while (nonce < MAX_TRIES) {
    if (signal?.aborted) throw new Error('aborted');
    const candidate = String(nonce);
    const buf = await crypto.subtle.digest('SHA-256', enc.encode(c.challenge + candidate));
    const hex = bytesToHex(new Uint8Array(buf));
    if (hex.startsWith(target)) {
      return { challenge: c.challenge, nonce: candidate };
    }
    nonce += 1;
  }
  throw new Error('captcha: gave up after too many attempts');
}

export async function solveFreshChallenge(): Promise<CaptchaSolution> {
  const c = await fetchChallenge();
  return solveChallenge(c);
}

function bytesToHex(buf: Uint8Array): string {
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i]!;
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}
