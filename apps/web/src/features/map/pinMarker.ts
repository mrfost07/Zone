import L from 'leaflet';
import type { Pin } from '@zone/shared';
import { sanitizeText, escapeHtml } from '@/lib/sanitize';
import { PIN_SVG, PIN_LABEL } from './pinIcons';

export interface PinMarker {
  addTo: (layer: L.LayerGroup) => void;
  removeFrom: (layer: L.LayerGroup) => void;
  update: (pin: Pin) => void;
}

interface Options {
  onDelete?: (id: string) => void;
}

/**
 * Render a Leaflet marker for a single Pin. Returns a small façade so the canvas component
 * doesn't need to know about Leaflet internals.
 *
 * Popup HTML is built from sanitized + HTML-escaped fields. The SVG icon is a fixed,
 * trusted string — never user input — so no escaping needed there.
 */
export function renderPinMarker(initial: Pin, opts: Options = {}): PinMarker {
  let pin = initial;
  const icon = makeIcon(pin);
  const marker = L.marker([pin.lat, pin.lng], { icon, riseOnHover: true });
  marker.bindPopup(buildPopupHtml(pin), {
    closeButton: false,
    maxWidth: 280,
    className: 'zone-pin-popup',
  });

  marker.on('popupopen', () => {
    if (!opts.onDelete) return;
    const popupEl = marker.getPopup()?.getElement();
    const btn = popupEl?.querySelector<HTMLButtonElement>('[data-action="delete"]');
    if (btn) btn.addEventListener('click', () => opts.onDelete?.(pin.id), { once: true });
  });

  return {
    addTo: (layer) => { marker.addTo(layer); },
    removeFrom: (layer) => { layer.removeLayer(marker); },
    update: (next) => {
      pin = next;
      marker.setLatLng([next.lat, next.lng]);
      marker.setIcon(makeIcon(next));
      marker.setPopupContent(buildPopupHtml(next));
    },
  };
}

function makeIcon(pin: Pin): L.DivIcon {
  return L.divIcon({
    className: 'zone-pin pixel-art',
    html: `<span class="zone-pin-shadow" aria-hidden="true"></span>${PIN_SVG[pin.type]}`,
    iconSize: [20, 24],
    iconAnchor: [10, 22],
    popupAnchor: [0, -20],
  });
}

function buildPopupHtml(pin: Pin): string {
  const handle = escapeHtml(pin.authorHandle);
  const label = PIN_LABEL[pin.type];
  let body = '';
  switch (pin.payload.type) {
    case 'NOTE':
      body = `<p class="zone-pin-popup__body">${escapeHtml(sanitizeText(pin.payload.text))}</p>`;
      break;
    case 'SONG': {
      const provider = pin.payload.provider;
      const id = encodeURIComponent(pin.payload.embedId);
      const src = provider === 'youtube'
        ? `https://www.youtube.com/embed/${id}`
        : `https://open.spotify.com/embed/${id}`;
      body = `<iframe class="zone-pin-popup__embed"
                src="${src}"
                width="240" height="80"
                frameborder="0"
                allow="encrypted-media; clipboard-write"
                referrerpolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-popups"
                title="Embedded ${escapeHtml(provider)} player"></iframe>`;
      break;
    }
    case 'GIF':
      body = `<video class="zone-pin-popup__gif" autoplay loop muted playsinline
                src="${escapeHtml(pin.payload.mp4Url)}"
                width="${pin.payload.width}" height="${pin.payload.height}"></video>`;
      break;
    case 'EMOJI':
      body = `<p class="zone-pin-popup__body zone-pin-popup__emoji">${escapeHtml(sanitizeText(pin.payload.char))}</p>`;
      break;
  }
  const deleteBtn = `<button type="button" class="zone-pin-popup__action" data-action="delete">delete</button>`;
  return `<div class="zone-pin-popup__inner">
    <p class="zone-pin-popup__meta">${label} &middot; ${handle}</p>
    ${body}
    <div class="zone-pin-popup__actions">${deleteBtn}</div>
  </div>`;
}
