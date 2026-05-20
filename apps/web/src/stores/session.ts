import { create } from 'zustand';
import type { Session } from '@zone/shared';
import { auth, ApiError } from '@/lib/api';

interface SessionState {
  session: Session | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** Ensure a session exists; creates an anonymous one if needed. Idempotent. */
  ensure: () => Promise<Session>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

/**
 * Session store.
 *
 * Anonymous-first: if `me` returns 401 (no cookie / expired), we automatically request a
 * new anonymous session. The user can later upgrade to a real account without losing their
 * pins (server-side: anon user record gets email + passwordHash attached).
 */
export const useSession = create<SessionState>((set, get) => ({
  session: null,
  status: 'idle',

  async ensure() {
    const current = get().session;
    if (current) return current;

    set({ status: 'loading' });
    try {
      const me = await auth.me();
      set({ session: me, status: 'ready' });
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        const fresh = await auth.anonymous();
        set({ session: fresh, status: 'ready' });
        return fresh;
      }
      set({ status: 'error' });
      throw err;
    }
  },

  async refresh() {
    try {
      const me = await auth.me();
      set({ session: me, status: 'ready' });
    } catch {
      set({ session: null, status: 'idle' });
    }
  },

  async logout() {
    try {
      await auth.logout();
    } finally {
      set({ session: null, status: 'idle' });
    }
  },
}));
