import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Pin } from '@zone/shared';
import { listPins } from '@/lib/api';
import { sanitizeText, escapeHtml } from '@/lib/sanitize';

/**
 * LivePreviewMapInner — the actual Leaflet instance.
 *
 * Loaded via React.lazy so its bundle is excluded from the homepage's initial JS.
 *
 * Design constraints honored:
 * - Tiles: CartoDB Voyager (free, no API key). De-saturated via CSS in the parent for tone.
 * - Pins: rendered as our pixel-art DivIcons (16x16 logical, scaled with crisp edges) so the
 *   "tactile pixel" voice carries onto the map. No heart/note emoji — just shapes.
 * - Read-only: scroll-wheel zoom and drag are enabled; pin creation is not.
 * - Popups sanitize their content with DOMPurify because Leaflet's `bindPopup` accepts raw HTML.
 */

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

const DEFAULT_CENTER: L.LatLngExpression = [25, 0];
const DEFAULT_ZOOM = 2;

export default function LivePreviewMapInner() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      worldCopyJump: true,
      zoomControl: false,
      attributionControl: true,
      // Read-only feel: keep drag + zoom but no double-click zoom (avoids accidental clicks).
      doubleClickZoom: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTR,
      maxZoom: 19,
      minZoom: 2,
      crossOrigin: 'anonymous',
    }).addTo(map);

    mapRef.current = map;

    const layer = L.layerGroup().addTo(map);
    const ac = new AbortController();

    void (async () => {
      try {
        const pins = await listPins({ limit: 50, signal: ac.signal });
        renderPins(layer, pins);
      } catch {
        // Preview is non-essential — silently fall back to an empty map.
      }
    })();

    return () => {
      ac.abort();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

/**
 * Render pins as pixel-art divIcons. Each pin type gets a distinct shape; the icon HTML is
 * a fixed, trusted SVG string (not user-supplied) so it does not need sanitization itself.
 * Popup content *does* contain user data and is sanitized.
 */
function renderPins(layer: L.LayerGroup, pins: Pin[]) {
  layer.clearLayers();
  for (const pin of pins) {
    const icon = makePinIcon(pin.type);
    const marker = L.marker([pin.lat, pin.lng], { icon, keyboard: false, riseOnHover: true });
    marker.bindPopup(buildPopupHtml(pin), {
      closeButton: false,
      maxWidth: 240,
      className: 'zone-pin-popup',
    });
    marker.addTo(layer);
  }
}

function makePinIcon(type: Pin['type']): L.DivIcon {
  const svg = PIN_SVG[type];
  return L.divIcon({
    className: 'zone-pin pixel-art',
    html: `<span class="zone-pin-shadow" aria-hidden="true"></span>${svg}`,
    iconSize: [20, 24],
    iconAnchor: [10, 22],
    popupAnchor: [0, -20],
  });
}

const PIN_SVG: Record<Pin['type'], string> = {
  // 16x16 logical, scaled to 20x24 box (with shadow underneath).
  // Shapes only — no emoji. All shapes use currentColor + a single accent pixel for life.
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

function buildPopupHtml(pin: Pin): string {
  const handle = escapeHtml(pin.authorHandle);
  let body = '';
  switch (pin.payload.type) {
    case 'NOTE':
      body = `<p class="zone-pin-popup__body">${escapeHtml(sanitizeText(pin.payload.text))}</p>`;
      break;
    case 'SONG':
      body = `<p class="zone-pin-popup__body">Song · ${escapeHtml(pin.payload.provider)}</p>`;
      break;
    case 'GIF':
      body = `<p class="zone-pin-popup__body">Gif</p>`;
      break;
    case 'EMOJI':
      body = `<p class="zone-pin-popup__body">${escapeHtml(sanitizeText(pin.payload.char))}</p>`;
      break;
  }
  return `<div class="zone-pin-popup__inner">
    <p class="zone-pin-popup__meta">${escapeHtml(pin.type)} &middot; ${handle}</p>
    ${body}
  </div>`;
}
