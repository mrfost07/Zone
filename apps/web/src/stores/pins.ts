import { create } from 'zustand';
import type { Pin, BoundingBox, CreatePinInput } from '@zone/shared';
import { SOCKET_EVENTS } from '@zone/shared';
import { pins as pinsApi } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useSession } from '@/stores/session';
import { solveFreshChallenge } from '@/lib/captcha';

interface PinsState {
  /** Pins in the current viewport, keyed by id for cheap dedupe on socket events. */
  byId: Map<string, Pin>;
  /** Reaction counts keyed by pinId then by kind. */
  reactions: Map<string, Record<string, number>>;
  loading: boolean;
  error: string | null;

  /** Currently active room (null = global). */
  roomId: string | null;
  setRoom: (roomId: string | null) => void;

  /** Fetch the visible pins for a viewport. */
  loadViewport: (bbox: BoundingBox) => Promise<void>;

  /** Create a pin (optimistic insert + server confirmation). */
  create: (input: CreatePinInput) => Promise<Pin>;
  remove: (id: string) => Promise<void>;
  react: (id: string, kind: string) => Promise<void>;

  /** Subscribe to realtime pin events. Returns an unsubscribe fn. */
  subscribe: () => () => void;

  /** Selector helpers. */
  list: () => Pin[];
}

export const usePins = create<PinsState>((set, get) => ({
  byId: new Map(),
  reactions: new Map(),
  loading: false,
  error: null,
  roomId: null,

  setRoom(roomId) {
    set({ roomId, byId: new Map() });
    const sock = getSocket();
    sock.emit(SOCKET_EVENTS.ROOM_JOIN, roomId);
  },

  async loadViewport(bbox) {
    set({ loading: true, error: null });
    try {
      const list = await pinsApi.list({ bbox, roomId: get().roomId, limit: 200 });
      const next = new Map(get().byId);
      for (const p of list) next.set(p.id, p);
      set({ byId: next, loading: false });
    } catch (err) {
      set({ loading: false, error: (err as Error).message });
    }
  },

  async create(input) {
    // Anonymous users solve a small proof-of-work captcha so spam carries real cost.
    let captcha: { challenge: string; nonce: string } | undefined;
    const isAnon = useSession.getState().session?.user.isAnonymous;
    if (isAnon) {
      try {
        captcha = await solveFreshChallenge();
      } catch {
        throw new Error('Could not solve captcha');
      }
    }
    const created = await pinsApi.create(input, captcha);
    const next = new Map(get().byId);
    next.set(created.id, created);
    set({ byId: next });
    return created;
  },

  async remove(id) {
    await pinsApi.remove(id);
    const next = new Map(get().byId);
    next.delete(id);
    set({ byId: next });
  },

  async react(id, kind) {
    const res = await pinsApi.react(id, kind);
    const nextReactions = new Map(get().reactions);
    const prev = nextReactions.get(id) ?? {};
    nextReactions.set(id, { ...prev, [res.kind]: res.count });
    set({ reactions: nextReactions });
  },

  subscribe() {
    const sock = getSocket();

    const onNew = (pin: Pin) => {
      const next = new Map(get().byId);
      next.set(pin.id, pin);
      set({ byId: next });
    };
    const onUpdate = (pin: Pin) => {
      const next = new Map(get().byId);
      next.set(pin.id, pin);
      set({ byId: next });
    };
    const onDelete = (payload: { id: string }) => {
      const next = new Map(get().byId);
      next.delete(payload.id);
      set({ byId: next });
    };
    const onReaction = (payload: { id: string; kind: string; count: number }) => {
      const next = new Map(get().reactions);
      const prev = next.get(payload.id) ?? {};
      next.set(payload.id, { ...prev, [payload.kind]: payload.count });
      set({ reactions: next });
    };

    sock.on(SOCKET_EVENTS.PIN_NEW, onNew);
    sock.on(SOCKET_EVENTS.PIN_UPDATE, onUpdate);
    sock.on(SOCKET_EVENTS.PIN_DELETE, onDelete);
    sock.on(SOCKET_EVENTS.PIN_REACTION, onReaction);

    return () => {
      sock.off(SOCKET_EVENTS.PIN_NEW, onNew);
      sock.off(SOCKET_EVENTS.PIN_UPDATE, onUpdate);
      sock.off(SOCKET_EVENTS.PIN_DELETE, onDelete);
      sock.off(SOCKET_EVENTS.PIN_REACTION, onReaction);
    };
  },

  list() {
    return Array.from(get().byId.values());
  },
}));
