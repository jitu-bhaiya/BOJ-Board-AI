/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { io, Socket } from 'socket.io-client';
import { BoardElement, BoardComment, UserPresence, WorkshopTimerState } from '../types/index';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(window.location.origin, {
      autoConnect: true,
      transports: ['websocket', 'polling']
    });
  }
  return socket;
}

export function joinBoardRoom(boardId: string, user: { id: string; name: string; avatarUrl?: string }) {
  const s = getSocket();
  if (s.connected) {
    s.emit('join-board', { boardId, user });
  } else {
    s.once('connect', () => {
      s.emit('join-board', { boardId, user });
    });
  }
}

export function leaveBoardRoom(boardId: string, userId: string) {
  if (socket) {
    socket.emit('leave-board', { boardId, userId });
  }
}

export function emitCursorMove(boardId: string, userId: string, x: number, y: number, activeElementId?: string) {
  if (socket && socket.connected) {
    socket.emit('cursor-move', { boardId, userId, x, y, activeElementId });
  }
}

export function emitElementUpsert(boardId: string, element: BoardElement) {
  if (socket && socket.connected) {
    socket.emit('element-upsert', { boardId, element });
  }
}

export function emitElementsBatchUpsert(boardId: string, elements: BoardElement[]) {
  if (socket && socket.connected) {
    socket.emit('elements-upsert-batch', { boardId, elements });
  }
}

export function emitElementDelete(boardId: string, elementId: string) {
  if (socket && socket.connected) {
    socket.emit('element-delete', { boardId, elementId });
  }
}

export function emitElementsBatchDelete(boardId: string, elementIds: string[]) {
  if (socket && socket.connected) {
    socket.emit('elements-delete-batch', { boardId, elementIds });
  }
}

export function subscribeToPresence(callback: (presenceList: UserPresence[]) => void) {
  const s = getSocket();
  s.on('presence-update', callback);
  return () => {
    s.off('presence-update', callback);
  };
}

export function subscribeToCursorMoves(callback: (cursor: UserPresence) => void) {
  const s = getSocket();
  s.on('cursor-moved', callback);
  return () => {
    s.off('cursor-moved', callback);
  };
}

export function subscribeToElementUpserts(callback: (element: BoardElement) => void) {
  const s = getSocket();
  s.on('element-upserted', callback);
  return () => {
    s.off('element-upserted', callback);
  };
}

export function subscribeToBatchElementUpserts(callback: (elements: BoardElement[]) => void) {
  const s = getSocket();
  s.on('elements-upserted-batch', callback);
  return () => {
    s.off('elements-upserted-batch', callback);
  };
}

export function subscribeToElementDeletes(callback: (elementId: string) => void) {
  const s = getSocket();
  s.on('element-deleted', callback);
  return () => {
    s.off('element-deleted', callback);
  };
}

export function subscribeToBatchElementDeletes(callback: (elementIds: string[]) => void) {
  const s = getSocket();
  s.on('elements-deleted-batch', callback);
  return () => {
    s.off('elements-deleted-batch', callback);
  };
}

export function emitTimerSync(timer: WorkshopTimerState) {
  if (socket && socket.connected) {
    socket.emit('timer-sync', timer);
  }
}

export function subscribeToTimerSync(callback: (timer: WorkshopTimerState) => void) {
  const s = getSocket();
  s.on('timer-synced', callback);
  return () => {
    s.off('timer-synced', callback);
  };
}

export function subscribeToComments(handlers: {
  onAdded: (comment: BoardComment) => void;
  onUpdated: (comment: BoardComment) => void;
  onDeleted: (commentId: string) => void;
}) {
  const s = getSocket();
  s.on('comment-added', handlers.onAdded);
  s.on('comment-updated', handlers.onUpdated);
  s.on('comment-deleted', handlers.onDeleted);
  return () => {
    s.off('comment-added', handlers.onAdded);
    s.off('comment-updated', handlers.onUpdated);
    s.off('comment-deleted', handlers.onDeleted);
  };
}
