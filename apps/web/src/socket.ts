import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

let socket: Socket | null = null;

export type RealtimeEvent =
  | 'world:tick'
  | 'award:nominations'
  | 'award:results'
  | 'rival:event'
  | 'market:update'
  | 'world:update'
  | 'world:connected'
  | 'socket:error';

export type RealtimeHandler = (event: RealtimeEvent, payload: unknown) => void;

export function connectSocket(handler: RealtimeHandler): void {
  disconnectSocket();
  const token = getToken();
  if (!token) return;
  socket = io({
    auth: { token },
    transports: ['websocket', 'polling'],
  });
  socket.on('connect_error', (error) => handler('socket:error', error.message));
  for (const event of [
    'world:tick',
    'award:nominations',
    'award:results',
    'rival:event',
    'market:update',
    'world:update',
    'world:connected',
  ] as RealtimeEvent[]) {
    socket.on(event, (payload: unknown) => handler(event, payload));
  }
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function isSocketConnected(): boolean {
  return Boolean(socket?.connected);
}
