import { useEffect, useState } from 'react';
import { useParams, Link } from '@tanstack/react-router';
import { rooms, ApiError, type Room } from '@/lib/api';
import { usePins } from '@/stores/pins';
import { useChat } from '@/stores/chat';
import { MapPage } from '@/features/map/MapPage';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import styles from './RoomPage.module.css';

/**
 * /r/:slug — room-scoped variant of the map.
 *
 * Resolves the slug to a Room via /api/rooms/:slug, sets the active roomId on the pins +
 * chat stores so all reads, writes, and realtime subscriptions are scoped to that room.
 *
 * The slug acts as the share token — anyone with the link gets read+write access (matches
 * `isPublic=false` rooms which are unguessable rather than ACL-gated; an explicit member
 * table can layer in later without changing this surface).
 */
export function RoomPage() {
  const { slug } = useParams({ strict: false }) as { slug: string };
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setPinRoom = usePins((s) => s.setRoom);
  const setChatRoom = useChat((s) => s.setRoom);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await rooms.get(slug);
        if (cancelled) return;
        setRoom(r);
        setPinRoom(r.id);
        setChatRoom(r.id);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof ApiError && err.status === 404 ? 'Room not found' : (err as Error).message;
        setError(msg);
      }
    })();
    return () => {
      cancelled = true;
      // Reset to global on unmount.
      setPinRoom(null);
      setChatRoom(null);
    };
  }, [slug, setPinRoom, setChatRoom]);


  if (error) {
    return (
      <div className={styles.empty}>
        <p className={styles.eyebrow}>room</p>
        <h1 className={styles.title}>{error}</h1>
        <p className={styles.body}>
          The slug <code className={styles.code}>{slug}</code> does not match any room you can
          access. It may have been removed, or the link may be wrong.
        </p>
        <Link to="/map">
          <Button variant="metal">Go to global map</Button>
        </Link>
      </div>
    );
  }

  if (!room) {
    return <div className={styles.loading}><p className="mono-hud">resolving room…</p></div>;
  }

  return (
    <>
      <div className={styles.roomBar}>
        <span className={styles.eyebrowInline}>room</span>
        <strong className={styles.slug}>{room.slug}</strong>
        <span className={styles.dot}>·</span>
        <ShareButton slug={room.slug} />
      </div>
      <MapPage />
    </>
  );
}

function ShareButton({ slug }: { slug: string }) {
  async function copy() {
    const url = `${window.location.origin}/r/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Share link copied', 'success');
    } catch {
      toast('Could not copy link', 'error');
    }
  }
  return <Button variant="ghost" size="sm" onClick={copy}>Copy share link</Button>;
}
