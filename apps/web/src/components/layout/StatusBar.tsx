import styles from './StatusBar.module.css';

/**
 * Status bar — 24px tall mono HUD strip pinned to the bottom of every page.
 * The pixel-typed voice of the product. Live values (online count, connection LED) will be
 * wired to the public stats socket in a later step; for now we render placeholders.
 */
export function StatusBar() {
  return (
    <footer className={styles.bar} role="contentinfo">
      <span className={styles.cell}>zone</span>
      <span className={styles.dot}>·</span>
      <span className={styles.cell}>v0.1.0</span>
      <span className={styles.dot}>·</span>
      <span className={styles.cell}>
        status: <span className={styles.led} aria-hidden="true" />
        <span>connecting</span>
      </span>
      <span className={styles.spacer} />
      <a href="https://github.com/mrfost07/Zone" className={styles.link}>
        github
      </a>
      <span className={styles.dot}>·</span>
      <a href="/legal/privacy" className={styles.link}>
        privacy
      </a>
      <span className={styles.dot}>·</span>
      <a href="/legal/terms" className={styles.link}>
        terms
      </a>
    </footer>
  );
}
