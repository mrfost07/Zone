import DOMPurify from 'isomorphic-dompurify';

/**
 * Server-side sanitizer for any user-supplied text. The server is the authoritative line of
 * defense — it strips *all* HTML before persistence. The client also sanitizes at render
 * time as a belt-and-braces measure.
 *
 * For pin notes / chat messages we want plain text only — no anchors, no images, no inline
 * styles. If we ever want rich text we must explicitly opt into specific safe tags here.
 */
const PLAIN_TEXT = {
  ALLOWED_TAGS: [] as string[],
  ALLOWED_ATTR: [] as string[],
  KEEP_CONTENT: true,
} as const;

export function sanitizeText(input: string): string {
  // Trim and collapse repeated whitespace before sanitizing — defends against trivial
  // padding-attacks against length checks.
  return DOMPurify.sanitize(input.replace(/\s+/g, ' ').trim(), PLAIN_TEXT);
}
