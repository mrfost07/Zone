import { useEffect, useMemo, useRef, useState } from 'react';
import { LIMITS } from '@zone/shared';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { sanitizeText } from '@/lib/sanitize';
import { Button } from '@/components/ui/Button';
import styles from './ChatPanel.module.css';

interface Props {
  onClose?: () => void;
}

/**
 * ChatPanel — docked-right chat for the active room (null = global).
 *
 * Behavior:
 *  - Subscribes to live messages via Socket.IO once on mount; unsubscribes on unmount.
 *  - Auto-scrolls to bottom on new messages unless the user has scrolled up
 *    (keep-position UX: don't yank the user away from older context).
 *  - Renders messages via plain text — sanitized at render even though server already
 *    sanitized; defense in depth.
 */
export function ChatPanel({ onClose }: Props) {
  const messages = useChat((s) => s.messages);
  const send = useChat((s) => s.send);
  const online = useChat((s) => s.online);
  const connected = useChat((s) => s.connected);
  const session = useSession((s) => s.session);

  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const stickToBottom = useRef(true);

  // Auto-scroll on new messages, but only if user is already pinned to the bottom.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
    stickToBottom.current = atBottom;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    send(draft);
    setDraft('');
    stickToBottom.current = true;
  }

  const handleLabel = useMemo(
    () => session?.user.handle ?? '…',
    [session?.user.handle],
  );

  return (
    <section className={styles.panel} aria-label="Chat">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>chat</p>
          <h2 className={styles.title}>Global</h2>
        </div>
        <div className={styles.meta}>
          <span className={styles.dotRow} aria-live="polite">
            <span
              className={`${styles.led} ${connected ? styles.ledOn : styles.ledOff}`}
              aria-hidden="true"
            />
            {connected ? 'live' : 'offline'} · {online} online
          </span>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close chat">
              Close
            </Button>
          )}
        </div>
      </header>

      <div className={styles.list} ref={listRef} onScroll={onScroll} role="log" aria-live="polite">
        {messages.length === 0 ? (
          <p className={styles.empty}>No messages yet. Say something.</p>
        ) : (
          messages.map((m) => (
            <article key={m.id} className={styles.message}>
              <header className={styles.messageHead}>
                <span className={styles.author}>{m.authorHandle}</span>
                <time
                  className={styles.timestamp}
                  dateTime={m.createdAt}
                  title={new Date(m.createdAt).toLocaleString()}
                >
                  {formatTime(m.createdAt)}
                </time>
              </header>
              <p className={styles.body}>{sanitizeText(m.body)}</p>
            </article>
          ))
        )}
      </div>

      <form className={styles.form} onSubmit={onSubmit}>
        <span className={styles.youAre} aria-hidden="true">{handleLabel}</span>
        <input
          className={styles.input}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Say something"
          maxLength={LIMITS.CHAT_BODY_MAX}
          aria-label="Message"
          autoComplete="off"
        />
        <Button type="submit" variant="accent" size="sm" disabled={!draft.trim() || !connected}>
          Send
        </Button>
      </form>
    </section>
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
