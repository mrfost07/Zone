import { io, type Socket } from 'socket.io-client';

/**
 * Singleton Socket.IO client.
 *
 * - One connection per browser tab. The connection is established lazily on first
 *   `getSocket()` call; subsequent calls reuse it.
 * - Uses the same domain as the API and relies on the httpOnly session cookie for auth —
 *   no JWT in handshake auth payload.
 * - `withCredentials` is required for the cookie to flow.
 */

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL ?? import.meta.env.VITE_API_URL ?? 'http://localhost:4000');

let singleton: Socket | null = null;

export function getSocket(): Socket {
  if (singleton) return singleton;
  singleton = io(SOCKET_URL, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5_000,
  });
  return singleton;
}

export function disconnectSocket(): void {
  if (singleton) {
    singleton.disconnect();
    singleton = null;
  }
}
