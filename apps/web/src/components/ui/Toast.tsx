import { create } from 'zustand';
import { useEffect } from 'react';
import styles from './Toast.module.css';

type ToastTone = 'info' | 'success' | 'warn' | 'error';

interface Toast {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastStore {
  toasts: Toast[];
  push: (message: string, tone?: ToastTone) => void;
  dismiss: (id: string) => void;
}

/**
 * Toast store — global, headless. Surface uses `<ToastViewport />`.
 * Toasts auto-dismiss after 4.5s; reduced-motion users get them queued without slide animation.
 */
export const useToast = create<ToastStore>((set, get) => ({
  toasts: [],
  push(message, tone = 'info') {
    const id = `t_${Math.random().toString(36).slice(2, 10)}`;
    set({ toasts: [...get().toasts, { id, message, tone }] });
    setTimeout(() => get().dismiss(id), 4500);
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));

export function toast(message: string, tone: ToastTone = 'info'): void {
  useToast.getState().push(message, tone);
}

export function ToastViewport() {
  const toasts = useToast((s) => s.toasts);
  const dismiss = useToast((s) => s.dismiss);

  useEffect(() => {
    // No-op: timers are owned by the store. Hook present to keep the API symmetric.
  }, []);

  return (
    <div className={styles.viewport} role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`${styles.toast} ${styles[`tone_${t.tone}`]}`}
          onClick={() => dismiss(t.id)}
        >
          <span className={styles.message}>{t.message}</span>
          <span className={styles.dismiss} aria-hidden="true">
            dismiss
          </span>
        </button>
      ))}
    </div>
  );
}
