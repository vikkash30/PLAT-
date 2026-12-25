import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';

/** Event names — must stay in sync with server/src/realtime/events.ts */
export const SOCKET_EVENTS = {
  ORDER_NEW: 'order:new',
  ORDER_UPDATED: 'order:updated',
  ORDER_ITEM_UPDATED: 'order:itemUpdated',
  SESSION_UPDATED: 'session:updated',
  PAYMENT_NEW: 'payment:new',
  MENU_UPDATED: 'menu:updated',
  TABLES_UPDATED: 'tables:updated',
  JOIN_TABLE: 'join:table',
  JOIN_STAFF: 'join:staff',
} as const;

let socket: Socket | null = null;

/** Lazily-created singleton socket (same-origin; Vite proxies /socket.io). */
export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      autoConnect: true,
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });
  }
  return socket;
}

export function joinStaffRoom(token: string) {
  const s = getSocket();
  const join = () => s.emit(SOCKET_EVENTS.JOIN_STAFF, { token });
  if (s.connected) join();
  else s.once('connect', join);
}

export function joinTableRoom(tableId: string, sessionId?: string) {
  const s = getSocket();
  const join = () => s.emit(SOCKET_EVENTS.JOIN_TABLE, { tableId, sessionId });
  if (s.connected) join();
  else s.once('connect', join);
}

/** Subscribes to a realtime event for the lifetime of the component. */
export function useSocketEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void,
  deps: unknown[] = [],
) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    const s = getSocket();
    const listener = (payload: T) => ref.current(payload);
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, ...deps]);
}
