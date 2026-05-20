import { describe, expect, it, beforeEach } from 'vitest';
import { _resetSpamGuardForTests, checkAndRecord } from './spam-guard.js';

describe('spam guard', () => {
  beforeEach(() => _resetSpamGuardForTests());

  it('allows under the burst limit', () => {
    for (let i = 0; i < 10; i++) {
      const r = checkAndRecord('u1', i, i);
      expect(r.ok).toBe(true);
    }
  });

  it('blocks when burst limit exceeded', () => {
    for (let i = 0; i < 12; i++) checkAndRecord('u1', i, i);
    const r = checkAndRecord('u1', 99, 99);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('burst');
  });

  it('blocks when many pins drop in a tight geo cluster', () => {
    for (let i = 0; i < 5; i++) checkAndRecord('u2', 42.36 + i * 0.0001, -71.05);
    const r = checkAndRecord('u2', 42.36005, -71.05);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('geo');
  });

  it('isolates state per user', () => {
    for (let i = 0; i < 12; i++) checkAndRecord('u3', i, i);
    const u4 = checkAndRecord('u4', 0, 0);
    expect(u4.ok).toBe(true);
  });
});
