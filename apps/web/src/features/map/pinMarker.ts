import L from 'leaflet';
import type { Pin } from '@zone/shared';
import { sanitizeText, escapeHtml } from '@/lib/sanitize';
import { PIN_SVG, PIN_LABEL } from './pinIcons';

export interface PinMarker {
  addTo: (layer: L.LayerGroup) => void;
  removeFrom: (layer: L.LayerGroup) => void;
  update: (pin: Pin) => void;
  updateReactions: (next: Record<string, number>) => void;
}

interface Options {
  onDelete?: (id: string) => void;
  onReact?: (id: string, kind: string) => void;
  onReport?: (id: string) => void;
  /** Live reaction counts keyed by `kind` — kept off the pin shape to allow cheap updates. */
  reactions?: Record<string, number>;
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
  let reactions = opts.reactions ?? {};
  const icon = makeIcon(pin);
  const marker = L.marker([pin.lat, pin.lng], { icon, riseOnHover: true });
  marker.bindPopup(buildPopupHtml(pin, reactions), {
    closeButton: false,
    maxWidth: 280,
    className: 'zone-pin-popup',
  });

  marker.on('popupopen', () => {
    const popupEl = marker.getPopup()?.getElement();
    if (!popupEl) return;

    if (opts.onDelete) {
      const del = popupEl.querySelector<HTMLButtonElement>('[data-action="delete"]');
      if (del) del.addEventListener('click', () => opts.onDelete?.(pin.id), { once: true });
    }
    if (opts.onReport) {
      const rep = popupEl.querySelector<HTMLButtonElement>('[data-action="report"]');
      if (rep) rep.addEventListener('click', () => opts.onReport?.(pin.id), { once: true });
    }
    if (opts.onReact) {
      popupEl.querySelectorAll<HTMLButtonElement>('[data-react]').forEach((btn) => {
        btn.addEventListener(
          'click',
          () => opts.onReact?.(pin.id, btn.dataset.react ?? ''),
          { once: true },
        );
      });
    }
  });

  return {
    addTo: (layer) => { marker.addTo(layer); },
    removeFrom: (layer) => { layer.removeLayer(marker); },
    update: (next) => {
      pin = next;
      marker.setLatLng([next.lat, next.lng]);
      marker.setIcon(makeIcon(next));
      marker.setPopupContent(buildPopupHtml(next, reactions));
    },
    updateReactions: (next) => {
      reactions = next;
      // Only refresh the popup if it's currently open — otherwise we just update state.
      if (marker.isPopupOpen()) {
        marker.setPopupContent(buildPopupHtml(pin, reactions));
      }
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

function buildPopupHtml(pin: Pin, reactions: Record<string, number>): string {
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

  // Reaction strip — five fixed kinds rendered as small mono chips.
  const REACTIONS: { kind: string; label: string }[] = [
    { kind: 'heart', label: '+1' },
    { kind: 'fire', label: 'fire' },
    { kind: 'eyes', label: 'eyes' },
    { kind: 'star', label: 'star' },
    { kind: 'laugh', label: 'lol' },
  ];
  const reactStrip = REACTIONS.map((r) => {
    const n = reactions[r.kind] ?? 0;
    return `<button type="button" class="zone-pin-popup__react" data-react="${r.kind}">${r.label}${
      n > 0 ? `<span class="zone-pin-popup__count">${n}</span>` : ''
    }</button>`;
  }).join('');

  const deleteBtn = `<button type="button" class="zone-pin-popup__action" data-action="delete">delete</button>`;
  const reportBtn = `<button type="button" class="zone-pin-popup__action zone-pin-popup__action--muted" data-action="report">report</button>`;
  return `<div class="zone-pin-popup__inner">
    <p class="zone-pin-popup__meta">${label} &middot; ${handle}</p>
    ${body}
    <div class="zone-pin-popup__reactions">${reactStrip}</div>
    <div class="zone-pin-popup__actions">${reportBtn}${deleteBtn}</div>
  </div>`;
}
