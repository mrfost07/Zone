import DOMPurify from 'isomorphic-dompurify';

/**
 * Defensive client-side sanitization for any user-supplied text we render.
 *
 * The server is the authoritative sanitizer — but we sanitize again at the render boundary
 * because (a) defense in depth and (b) some surfaces (like Leaflet popups, which use
 * `bindPopup(htmlString)`) expect raw HTML strings rather than React nodes.
 *
 * Configured to strip *all* tags and attributes by default — pin notes are plain text, not
 * rich HTML. If we ever support rich text we must explicitly opt into safe tags here.
 */
const PLAIN_TEXT_CONFIG = {
  ALLOWED_TAGS: [] as string[],
  ALLOWED_ATTR: [] as string[],
  KEEP_CONTENT: true,
} as const;

export function sanitizeText(input: string): string {
  return DOMPurify.sanitize(input, PLAIN_TEXT_CONFIG);
}

/** Safe escape for inserting a string into an HTML attribute or text node. */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
