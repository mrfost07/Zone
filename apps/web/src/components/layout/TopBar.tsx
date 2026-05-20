import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import styles from './TopBar.module.css';
import { Logo } from '@/components/brand/Logo';
import { useSession } from '@/stores/session';
import { UpgradeAccountDialog } from '@/features/auth/UpgradeAccountDialog';

/**
 * Top bar — 56px brushed-metal strip across the viewport.
 * Holds: brand mark, primary nav, account control.
 *
 * The account control reflects session state:
 *  - no session yet (booting)        : neutral mono "…"
 *  - anonymous session                : "claim account" entry into UpgradeAccountDialog
 *  - upgraded account                 : the user's handle (read-only label for now;
 *                                       full account menu lands later)
 */
export function TopBar() {
  const session = useSession((s) => s.session);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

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
        <Link to="/about" className={styles.navLink} activeProps={{ className: styles.navLinkActive }}>
          About
        </Link>
        <span className={styles.navDivider} aria-hidden="true" />
        {session?.user.isAnonymous === false ? (
          <span className={styles.handle} title={session.user.handle}>
            {session.user.handle}
          </span>
        ) : session?.user.isAnonymous ? (
          <button type="button" className={styles.upgrade} onClick={() => setUpgradeOpen(true)}>
            Claim account
          </button>
        ) : (
          <span className={styles.handle} aria-hidden="true">…</span>
        )}
      </nav>
      <UpgradeAccountDialog open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
    </header>
  );
}
