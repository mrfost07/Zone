import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ApiError, moderation } from '@/lib/api';
import { useSession } from '@/stores/session';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import type { QueueItem } from './types';
import styles from './ModerationPage.module.css';

/**
 * /moderation — moderator-only triage queue.
 *
 * Surface keeps the same Tactile-Pixel voice as the rest of the app: HUD eyebrows + mono
 * meta, paper rows, accent highlights on the report counts. Hide / Restore are the only
 * actions; deletion stays with the pin's author by design.
 */
export function ModerationPage() {
  const ensureSession = useSession((s) => s.ensure);
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [forbidden, setForbidden] = useState(false);

  async function refresh() {
    try {
      const list = await moderation.queue();
      setItems(list);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setForbidden(true);
      } else {
        toast(`Could not load queue: ${(err as Error).message}`, 'error');
      }
    }
  }

  useEffect(() => {
    void (async () => {
      await ensureSession();
      await refresh();
    })();
  }, [ensureSession]);

  if (forbidden) {
    return (
      <div className={styles.page}>
        <p className={styles.eyebrow}>moderation</p>
        <h1 className={styles.title}>Moderators only</h1>
        <p className={styles.forbidden}>
          You need the <code>moderator</code> or <code>admin</code> role on your account to
          view this page.{' '}
          <Link to="/map" style={{ color: 'var(--accent)' }}>
            Return to the map
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <p className={styles.eyebrow}>moderation / queue</p>
      <h1 className={styles.title}>Reports awaiting review</h1>

      {items === null ? (
        <p className="mono-hud">loading queue…</p>
      ) : items.length === 0 ? (
        <p className={styles.empty}>Inbox zero. Nothing reported.</p>
      ) : (
        <div className={styles.list}>
          {items.map((it) => (
            <ItemRow key={it.pinId} item={it} onResolved={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}

function ItemRow({ item, onResolved }: { item: QueueItem; onResolved: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);

  async function act(action: 'hide' | 'restore') {
    setBusy(true);
    try {
      if (action === 'hide') await moderation.hide(item.pinId);
      else await moderation.restore(item.pinId);
      toast(action === 'hide' ? 'Pin hidden' : 'Pin restored', 'success');
      await onResolved();
    } catch (err) {
      toast(`Could not ${action} pin: ${(err as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={styles.item}>
      <div>
        <div className={styles.meta}>
          <span className={styles.count}>{item.reportCount} report{item.reportCount === 1 ? '' : 's'}</span>
          <span aria-hidden="true">·</span>
          <span>{item.authorHandle}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={item.firstReportAt}>{relative(item.firstReportAt)}</time>
        </div>
        <p className={styles.body}>{item.lastReason}</p>
      </div>
      <div className={styles.actions}>
        <Button size="sm" variant="metal" onClick={() => act('restore')} disabled={busy}>
          Restore
        </Button>
        <Button size="sm" variant="accent" onClick={() => act('hide')} disabled={busy}>
          Hide
        </Button>
      </div>
    </article>
  );
}

function relative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
