import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PixelGlobe } from './PixelGlobe';
import styles from './HomePage.module.css';

/**
 * Homepage skeleton.
 *
 * Sections:
 *   1. Hero        — headline, sub, primary + secondary CTA, pixel globe
 *   2. Cards       — what you can drop (Note / Song / Gif / Chat)
 *   3. Live preview placeholder (Leaflet lazy-loaded in a later step)
 *   4. How it works
 *   5. Principles
 *
 * This step ships the structure and styling; live data (pin count, preview map) lands next.
 */
export function HomePage() {
  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>An interactive world map</p>
          <h1 id="hero-title" className={styles.title}>
            A map of everywhere
            <br />
            someone left a sign.
          </h1>
          <p className={styles.sub}>
            Drop a note, a song, a gif, a chat. From any point on Earth. Anonymous by default —
            no signup required.
          </p>
          <div className={styles.ctas}>
            <Link to="/map">
              <Button variant="accent" size="lg">
                Enter the map
              </Button>
            </Link>
            <Link to="/about" className={styles.secondaryCta}>
              How it works
              <span aria-hidden="true" className={styles.arrow}>
                →
              </span>
            </Link>
          </div>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <PixelGlobe size={320} />
          <p className={styles.hudCounter}>
            <span className={styles.count}>· · ·</span> pins · <span className={styles.count}>· · ·</span> online
          </p>
        </div>
      </section>

      <section className={styles.cards} aria-labelledby="drop-title">
        <h2 id="drop-title" className={styles.sectionTitle}>
          What you can drop
        </h2>
        <div className={styles.cardGrid}>
          <Card material="paper" className={styles.objectCard}>
            <div className={styles.cardKind}>NOTE</div>
            <p>A short message. Pinned to a place that matters to you.</p>
          </Card>
          <Card material="paper" className={styles.objectCard}>
            <div className={styles.cardKind}>SONG</div>
            <p>A Spotify or YouTube link. Played from where it was heard.</p>
          </Card>
          <Card material="paper" className={styles.objectCard}>
            <div className={styles.cardKind}>GIF</div>
            <p>A reaction. Search Giphy without leaving the map.</p>
          </Card>
          <Card material="paper" className={styles.objectCard}>
            <div className={styles.cardKind}>CHAT</div>
            <p>Talk to whoever else is on the map right now.</p>
          </Card>
        </div>
      </section>

      <section className={styles.preview} aria-labelledby="preview-title">
        <h2 id="preview-title" className={styles.sectionTitle}>
          Live, right now
        </h2>
        <div className={styles.previewFrame} aria-label="Live preview placeholder">
          <p className="mono-hud">[ live preview map mounts here in step 5.5 ]</p>
        </div>
        <Link to="/map">
          <Button variant="metal">Open the full map</Button>
        </Link>
      </section>

      <section className={styles.principles} aria-labelledby="principles-title">
        <h2 id="principles-title" className={styles.sectionTitle}>
          Principles
        </h2>
        <div className={styles.principleGrid}>
          <Card material="flat">
            <h3 className={styles.principleHead}>No tracking beyond what runs the service.</h3>
            <p className={styles.principleBody}>
              Logs are minimal and short-lived. We don’t sell your activity.
            </p>
          </Card>
          <Card material="flat">
            <h3 className={styles.principleHead}>Open source.</h3>
            <p className={styles.principleBody}>
              The repository is public — read every line, file an issue, send a PR.
            </p>
          </Card>
          <Card material="flat">
            <h3 className={styles.principleHead}>Your pin, your delete button.</h3>
            <p className={styles.principleBody}>
              Anything you drop is yours to remove, anytime, no questions asked.
            </p>
          </Card>
        </div>
      </section>
    </>
  );
}
