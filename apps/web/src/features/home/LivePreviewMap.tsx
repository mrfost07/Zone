import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import styles from './LivePreviewMap.module.css';

/**
 * LivePreviewMap — the homepage's read-only Leaflet snippet.
 *
 * Performance:
 * - The Leaflet bundle is split out via a dynamic import and only loaded when this component
 *   becomes visible (IntersectionObserver). The homepage above-the-fold paint stays small.
 * - We render a tagged frame with HUD corner brackets and a "live" caption while loading,
 *   so the layout doesn't shift when the map mounts.
 *
 * Behavior:
 * - Read-only: drag and zoom enabled, drop-pin and chat disabled. The full experience lives
 *   on `/map`.
 * - Empty pin state is rendered without pretending to be live data — no fake counts.
 */

const InnerMap = lazy(() => import('./LivePreviewMapInner'));

export function LivePreviewMap() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    if (shouldLoad) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setShouldLoad(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px 0px', threshold: 0.01 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [shouldLoad]);

  return (
    <div ref={wrapRef} className={styles.frame} aria-label="Live preview of the public map">
      {/* HUD corner brackets — purely decorative, kept outside the map for crisp pixel edges */}
      <span className={`${styles.bracket} ${styles.tl}`} aria-hidden="true" />
      <span className={`${styles.bracket} ${styles.tr}`} aria-hidden="true" />
      <span className={`${styles.bracket} ${styles.bl}`} aria-hidden="true" />
      <span className={`${styles.bracket} ${styles.br}`} aria-hidden="true" />
      <span className={styles.caption}>read-only preview</span>

      <div className={styles.mapHost}>
        {shouldLoad ? (
          <Suspense fallback={<MapSkeleton />}>
            <InnerMap />
          </Suspense>
        ) : (
          <MapSkeleton />
        )}
      </div>
    </div>
  );
}

function MapSkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-live="polite">
      <span className="mono-hud">loading map…</span>
    </div>
  );
}
