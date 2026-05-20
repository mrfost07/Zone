/**
 * Map page — placeholder.
 * The real Leaflet canvas mounts here in step 6 (split into its own route-level chunk).
 */
export function MapPage() {
  return (
    <div
      style={{
        flex: 1,
        display: 'grid',
        placeItems: 'center',
        padding: 'var(--space-12)',
        color: 'var(--text-secondary)',
      }}
    >
      <div style={{ textAlign: 'center', maxWidth: '44ch' }}>
        <h1 style={{ marginBottom: 'var(--space-3)' }}>Map</h1>
        <p>
          The interactive Leaflet canvas will mount here. The route is wired so deep links work
          today; the canvas, pin layers, and chat panel land in the next steps.
        </p>
      </div>
    </div>
  );
}
