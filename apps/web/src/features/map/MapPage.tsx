import { useCallback, useEffect, useState } from 'react';
import type { CreatePinInput, Coordinates } from '@zone/shared';
import { MapCanvas } from './MapCanvas';
import { PinForm } from './PinForm';
import { ChatPanel } from '@/features/chat/ChatPanel';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { useSession } from '@/stores/session';
import { usePins } from '@/stores/pins';
import { useChat } from '@/stores/chat';
import styles from './MapPage.module.css';

/**
 * /map — the full interactive experience.
 *
 * Layout:
 *  ┌──────────────────────────────────────────────────┐
 *  │                                            [chat]│
 *  │             Map canvas (flex 1)            [    ]│
 *  │                                            [   ]│
 *  └──────────────────────────────────────────────────┘
 *
 * Click anywhere empty to drop a pin. The chat panel docks right and is dismissable on
 * narrow viewports.
 */
export function MapPage() {
  const ensureSession = useSession((s) => s.ensure);
  const createPin = usePins((s) => s.create);
  const subscribeChat = useChat((s) => s.subscribe);
  const loadHistory = useChat((s) => s.loadHistory);

  const [draft, setDraft] = useState<Coordinates | null>(null);
  const [chatOpen, setChatOpen] = useState(true);

  // Boot: ensure we have an anonymous session, then prime chat history + subscribe.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await ensureSession();
        if (cancelled) return;
        await loadHistory();
      } catch (err) {
        toast(`Could not start session: ${(err as Error).message}`, 'error');
      }
    })();
    const unsub = subscribeChat();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ensureSession, loadHistory, subscribeChat]);

  const onMapClick = useCallback((lat: number, lng: number) => {
    setDraft({ lat, lng });
  }, []);

  async function handleCreate(input: CreatePinInput) {
    try {
      await createPin(input);
      toast('Pin dropped', 'success');
      setDraft(null);
    } catch (err) {
      toast(`Could not drop pin: ${(err as Error).message}`, 'error');
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.canvas}>
        <MapCanvas onMapClick={onMapClick} />
        <div className={styles.hudHint}>
          <span className="mono-hud">click any empty spot to drop a pin</span>
        </div>
        <div className={styles.chatToggle}>
          <Button
            variant="metal"
            size="sm"
            onClick={() => setChatOpen((v) => !v)}
            aria-pressed={chatOpen}
          >
            {chatOpen ? 'Hide chat' : 'Show chat'}
          </Button>
        </div>
      </div>

      {chatOpen && (
        <aside className={styles.chatDock} aria-label="Chat">
          <ChatPanel onClose={() => setChatOpen(false)} />
        </aside>
      )}

      <PinForm
        open={draft !== null}
        lat={draft?.lat ?? 0}
        lng={draft?.lng ?? 0}
        roomId={null}
        onSubmit={handleCreate}
        onCancel={() => setDraft(null)}
      />
    </div>
  );
}
