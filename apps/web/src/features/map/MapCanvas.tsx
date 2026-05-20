import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { usePins } from '@/stores/pins';
import { useMapStore } from '@/stores/map';
import { renderPinMarker, type PinMarker } from './pinMarker';
import type { Pin } from '@zone/shared';

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

interface Props {
  /** Called with lat/lng when the user clicks an empty point on the map. */
  onMapClick: (lat: number, lng: number) => void;
}

/**
 * MapCanvas — the full Leaflet map for /map.
 *
 * Owns:
 *  - Leaflet instance + tile layer
 *  - Pin marker layer; reconciles against `usePins` state diffs
 *  - Click-to-drop interaction (delegated to parent via `onMapClick`)
 *  - Viewport tracking; pushes bbox to the map store and triggers loadViewport (debounced)
 *
 * Does NOT own:
 *  - The drop-pin form modal — that lives in MapPage so it can compose with toasts/state.
 */
export function MapCanvas({ onMapClick }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, PinMarker>>(new Map());

  const setBbox = useMapStore((s) => s.setBbox);
  const loadViewport = usePins((s) => s.loadViewport);
  const subscribePins = usePins((s) => s.subscribe);
  const removePin = usePins((s) => s.remove);
  const reactPin = usePins((s) => s.react);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [25, 0],
      zoom: 3,
      worldCopyJump: true,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19, minZoom: 2 }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    // Click-to-drop. Markers swallow the click — only empty space reaches here.
    map.on('click', (e) => onMapClick(e.latlng.lat, e.latlng.lng));

    let debounce: ReturnType<typeof setTimeout> | null = null;
    const pushBbox = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        const b = map.getBounds();
        const bbox = {
          south: b.getSouth(), west: b.getWest(),
          north: b.getNorth(), east: b.getEast(),
        };
        setBbox(bbox);
        void loadViewport(bbox);
      }, 250);
    };
    map.on('moveend', pushBbox);
    pushBbox(); // initial

    const unsub = subscribePins();

    return () => {
      unsub();
      if (debounce) clearTimeout(debounce);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, [onMapClick, setBbox, loadViewport, subscribePins]);

  // Reconcile markers against pin state.
  const pinList = usePins((s) => s.list());
  const reactions = usePins((s) => s.reactions);
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const seen = new Set<string>();
    for (const pin of pinList) {
      seen.add(pin.id);
      const existing = markersRef.current.get(pin.id);
      const pinReactions = reactions.get(pin.id) ?? {};
      if (!existing) {
        const m = renderPinMarker(pin, {
          onDelete: (id) => void removePin(id),
          onReact: (id, kind) => void reactPin(id, kind),
          onReport: (id) => {
            const reason = window.prompt('Why are you reporting this pin?');
            if (!reason) return;
            void import('@/lib/api').then(({ pins }) => pins.report(id, reason));
          },
          reactions: pinReactions,
        });
        m.addTo(layer);
        markersRef.current.set(pin.id, m);
      } else {
        existing.update(pin);
        existing.updateReactions(pinReactions);
      }
    }
    // Remove markers for pins that left the viewport.
    for (const [id, m] of markersRef.current) {
      if (!seen.has(id)) {
        m.removeFrom(layer);
        markersRef.current.delete(id);
      }
    }
  }, [pinList, reactions, removePin, reactPin]);

  return <div ref={containerRef} className="zone-map-canvas" />;
}

export type { Pin };
