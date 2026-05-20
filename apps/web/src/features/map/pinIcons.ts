import type { PinType } from '@zone/shared';

/**
 * Pixel-art SVG icons for pin markers. Inline strings (not React) because Leaflet's
 * DivIcon takes raw HTML. Kept as data — no executable code, no user content.
 *
 * Discipline:
 *  - 16x16 logical grid, scaled to 20px square via Leaflet iconSize.
 *  - Two colors per icon max: a body color + the single accent.
 *  - No emoji, no glyphs from icon fonts.
 */
export const PIN_SVG: Record<PinType, string> = {
  NOTE: `<svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="11" height="12" fill="#F7F5EF"/>
    <rect x="13" y="2" width="2" height="2" fill="#E94E2B"/>
    <rect x="2" y="2" width="11" height="12" fill="none" stroke="#0E1014"/>
    <rect x="4" y="5" width="7" height="1" fill="#262A33"/>
    <rect x="4" y="7" width="7" height="1" fill="#262A33"/>
    <rect x="4" y="9" width="5" height="1" fill="#262A33"/>
  </svg>`,
  SONG: `<svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true">
    <circle cx="8" cy="8" r="6" fill="#0E1014"/>
    <circle cx="8" cy="8" r="2" fill="#E94E2B"/>
    <rect x="5" y="3" width="1" height="1" fill="#5A6072"/>
  </svg>`,
  GIF: `<svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="3" width="12" height="10" fill="#262A33"/>
    <rect x="3" y="4" width="10" height="8" fill="#5A6072"/>
    <rect x="2" y="3" width="1" height="1" fill="#F7F5EF"/>
    <rect x="13" y="3" width="1" height="1" fill="#F7F5EF"/>
    <rect x="2" y="12" width="1" height="1" fill="#F7F5EF"/>
    <rect x="13" y="12" width="1" height="1" fill="#F7F5EF"/>
    <rect x="2" y="7" width="1" height="2" fill="#F7F5EF"/>
    <rect x="13" y="7" width="1" height="2" fill="#F7F5EF"/>
  </svg>`,
  EMOJI: `<svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M2 4 H12 V11 H7 L4 14 V11 H2 Z" fill="#F7F5EF" stroke="#0E1014"/>
    <rect x="5" y="7" width="1" height="1" fill="#0E1014"/>
    <rect x="9" y="7" width="1" height="1" fill="#0E1014"/>
  </svg>`,
};

/** Tone label shown on inline pin chips. Mono / HUD voice. */
export const PIN_LABEL: Record<PinType, string> = {
  NOTE: 'NOTE',
  SONG: 'SONG',
  GIF: 'GIF',
  EMOJI: 'CHAT',
};
