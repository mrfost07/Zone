import { describe, expect, it } from 'vitest';
import { CreatePinInputSchema, PinPayloadSchema } from './pins.js';

describe('PinPayloadSchema', () => {
  it('accepts a valid NOTE payload', () => {
    const result = PinPayloadSchema.safeParse({ type: 'NOTE', text: 'hello world' });
    expect(result.success).toBe(true);
  });

  it('rejects empty NOTE text', () => {
    const result = PinPayloadSchema.safeParse({ type: 'NOTE', text: '   ' });
    expect(result.success).toBe(false);
  });

  it('rejects unknown pin type', () => {
    const result = PinPayloadSchema.safeParse({ type: 'BOGUS', text: 'x' });
    expect(result.success).toBe(false);
  });
});

describe('CreatePinInputSchema', () => {
  it('rejects out-of-range latitude', () => {
    const result = CreatePinInputSchema.safeParse({
      lat: 91,
      lng: 0,
      payload: { type: 'NOTE', text: 'x' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown extra keys (strict)', () => {
    const result = CreatePinInputSchema.safeParse({
      lat: 0,
      lng: 0,
      payload: { type: 'NOTE', text: 'x' },
      hacker: 'yes',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a valid input', () => {
    const result = CreatePinInputSchema.safeParse({
      lat: 42.36,
      lng: -71.05,
      payload: { type: 'NOTE', text: 'hello' },
    });
    expect(result.success).toBe(true);
  });
});
