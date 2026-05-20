import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { issueChallenge, verifyChallenge } from './pow.js';

function findNonce(challenge: string, difficulty: number): string {
  const target = '0'.repeat(difficulty);
  for (let n = 0; n < 5_000_000; n++) {
    const candidate = String(n);
    const hex = createHash('sha256').update(challenge).update(candidate).digest('hex');
    if (hex.startsWith(target)) return candidate;
  }
  throw new Error('did not find a nonce');
}

describe('PoW captcha', () => {
  it('verifies a valid solution exactly once', () => {
    const c = issueChallenge(2);
    const nonce = findNonce(c.challenge, c.difficulty);
    expect(verifyChallenge({ challenge: c.challenge, nonce, difficulty: c.difficulty })).toBe(true);
    // Re-using the same challenge fails.
    expect(verifyChallenge({ challenge: c.challenge, nonce, difficulty: c.difficulty })).toBe(false);
  });

  it('rejects an invalid nonce', () => {
    const c = issueChallenge(2);
    expect(verifyChallenge({ challenge: c.challenge, nonce: 'wrong', difficulty: c.difficulty })).toBe(false);
  });

  it('rejects an unknown challenge', () => {
    expect(verifyChallenge({ challenge: 'a'.repeat(32), nonce: '0', difficulty: 1 })).toBe(false);
  });

  it('rejects malformed inputs', () => {
    expect(verifyChallenge({ challenge: 'short', nonce: '0' })).toBe(false);
    expect(verifyChallenge({ challenge: 'a'.repeat(32), nonce: '' })).toBe(false);
  });
});
