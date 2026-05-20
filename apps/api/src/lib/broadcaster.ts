import type { ChatMessage, Pin } from '@zone/shared';

/**
 * Broadcaster — abstracts realtime fan-out so route handlers don't depend on Socket.IO
 * directly. The Socket.IO plugin registers a concrete implementation; tests can substitute
 * a no-op broadcaster.
 */
export interface Broadcaster {
  broadcastPinNew(pin: Pin): void;
  broadcastPinUpdate(pin: Pin): void;
  broadcastPinDelete(pinId: string): void;
  broadcastPinReaction(pinId: string, kind: string, count: number): void;
  broadcastChatMessage(msg: ChatMessage): void;
}

/** No-op broadcaster — used by tests and as a default before Socket.IO is registered. */
export const NOOP_BROADCASTER: Broadcaster = {
  broadcastPinNew: () => {},
  broadcastPinUpdate: () => {},
  broadcastPinDelete: () => {},
  broadcastPinReaction: () => {},
  broadcastChatMessage: () => {},
};
