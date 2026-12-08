import type { Server } from 'socket.io';
import type { AwardShowView } from '@label/shared-types';

let io: Server | null = null;

export function setRealtimeServer(server: Server): void {
  io = server;
}

export function emitToWorld(worldId: string, event: string, payload: unknown): void {
  io?.to(`world:${worldId}`).emit(event, payload);
}

export interface RealtimeTickPayload {
  worldId: string;
  week: number;
  actorUserId: string;
  nominations: AwardShowView | null;
  results: AwardShowView | null;
  rivalEvents: string[];
  fogOfWar: boolean;
}

export function broadcastTick(payload: RealtimeTickPayload): void {
  emitToWorld(payload.worldId, 'world:tick', {
    week: payload.week,
    actorUserId: payload.actorUserId,
    at: new Date().toISOString(),
  });
  if (payload.nominations) {
    emitToWorld(payload.worldId, 'award:nominations', payload.nominations);
  }
  if (payload.results) {
    emitToWorld(payload.worldId, 'award:results', payload.results);
  }
  if (payload.rivalEvents.length > 0) {
    emitToWorld(
      payload.worldId,
      'rival:event',
      payload.fogOfWar
        ? { masked: true, message: 'A rival label made a major move this week.' }
        : { masked: false, messages: payload.rivalEvents },
    );
  }
}

export function broadcastMarket(worldId: string, trend: unknown): void {
  emitToWorld(worldId, 'market:update', trend);
}

export function broadcastWorldUpdate(worldId: string, payload: { week: number; message: string }): void {
  emitToWorld(worldId, 'world:update', payload);
}
