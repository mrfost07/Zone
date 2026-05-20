/**
 * About page — placeholder. Will hold the project rationale, tech credits, and license info.
 */
export function AboutPage() {
  return (
    <div style={{ padding: 'var(--space-12)', maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ marginBottom: 'var(--space-6)' }}>About Zone</h1>
      <p style={{ color: 'var(--text-secondary)' }}>
        Zone is an interactive world map where anyone can leave a sign — a note, a song, a gif,
        or a chat message — pinned to a place on Earth. Open source, anonymous by default.
      </p>
    </div>
  );
}
