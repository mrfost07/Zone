import { describe, expect, it } from 'vitest';
import { sanitizeText } from './sanitize.js';

describe('sanitizeText', () => {
  it('strips HTML tags', () => {
    expect(sanitizeText('<b>hi</b> <script>alert(1)</script>')).toBe('hi');
  });
  it('keeps plain text unchanged', () => {
    expect(sanitizeText('hello there')).toBe('hello there');
  });
  it('collapses whitespace and trims', () => {
    expect(sanitizeText('  a   b\t\nc  ')).toBe('a b c');
  });
  it('preserves apostrophes and punctuation', () => {
    expect(sanitizeText("can't stop, won't stop!")).toBe("can't stop, won't stop!");
  });
  it('returns empty string for HTML-only input', () => {
    expect(sanitizeText('<img src=x onerror=alert(1)>')).toBe('');
  });
});
