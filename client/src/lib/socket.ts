import { io, type Socket } from 'socket.io-client';
import { P2PSocket } from './p2pSocket';

export type GameSocket = Socket | P2PSocket;

let sharedSocket: GameSocket | null = null;

function shouldUseP2P(): boolean {
  if (import.meta.env.VITE_TRANSPORT === 'p2p') return true;
  if (import.meta.env.VITE_SERVER_URL) return false;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return true;
  }
  return false;
}

export function getSocket(): GameSocket {
  if (!sharedSocket) {
    if (shouldUseP2P()) {
      sharedSocket = new P2PSocket();
    } else {
      const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;
      sharedSocket = io(serverUrl, {
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 800,
      });
    }
  }
  return sharedSocket;
}
