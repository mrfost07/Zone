import { Link } from '@tanstack/react-router';
import styles from './TopBar.module.css';
import { Logo } from '@/components/brand/Logo';

/**
 * Top bar — 56px brushed-metal strip across the viewport.
 * Holds: brand mark, primary nav, account / theme toggle (later).
 */
export function TopBar() {
  return (
    <header className={styles.bar} role="banner">
      <Link to="/" className={styles.brand} aria-label="Zone — home">
        <Logo size={20} />
        <span className={styles.brandName}>Zone</span>
      </Link>
      <nav className={styles.nav} aria-label="Primary">
        <Link to="/map" className={styles.navLink} activeProps={{ className: styles.navLinkActive }}>
          Map
        </Link>
        <Link
          to="/about"
          className={styles.navLink}
          activeProps={{ className: styles.navLinkActive }}
        >
          About
        </Link>
      </nav>
    </header>
  );
}
