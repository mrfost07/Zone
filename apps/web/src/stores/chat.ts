import { create } from 'zustand';
import type { ChatMessage, SendChatInput } from '@zone/shared';
import { SOCKET_EVENTS, LIMITS } from '@zone/shared';
import { chat as chatApi } from '@/lib/api';
import { getSocket } from '@/lib/socket';

interface ChatState {
  messages: ChatMessage[];
  online: number;
  connected: boolean;
  roomId: string | null;

  setRoom: (roomId: string | null) => void;
  loadHistory: () => Promise<void>;
  send: (body: string) => void;
  subscribe: () => () => void;
}

const MAX_BUFFER = 200;

export const useChat = create<ChatState>((set, get) => ({
  messages: [],
  online: 0,
  connected: false,
  roomId: null,

  setRoom(roomId) {
    set({ roomId, messages: [] });
  },

  async loadHistory() {
    const list = await chatApi.history(get().roomId, 50);
    set({ messages: list });
  },

  send(body) {
    const trimmed = body.trim();
    if (!trimmed) return;
    if (trimmed.length > LIMITS.CHAT_BODY_MAX) return;
    const sock = getSocket();
    const payload: SendChatInput = { body: trimmed, roomId: get().roomId };
    sock.emit(SOCKET_EVENTS.CHAT_SEND, payload);
  },

  subscribe() {
    const sock = getSocket();

    const onConnect = () => set({ connected: true });
    const onDisconnect = () => set({ connected: false });
    const onMessage = (msg: ChatMessage) => {
      const next = [...get().messages, msg];
      if (next.length > MAX_BUFFER) next.splice(0, next.length - MAX_BUFFER);
      set({ messages: next });
    };
    const onPresence = (p: { online: number }) => set({ online: p.online });

    sock.on('connect', onConnect);
    sock.on('disconnect', onDisconnect);
    sock.on(SOCKET_EVENTS.CHAT_NEW, onMessage);
    sock.on(SOCKET_EVENTS.PRESENCE_TICK, onPresence);

    if (sock.connected) onConnect();

    return () => {
      sock.off('connect', onConnect);
      sock.off('disconnect', onDisconnect);
      sock.off(SOCKET_EVENTS.CHAT_NEW, onMessage);
      sock.off(SOCKET_EVENTS.PRESENCE_TICK, onPresence);
    };
  },
}));
