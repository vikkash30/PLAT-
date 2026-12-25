import type { Server as HttpServer } from 'http';
import { Server as SocketServer, type Socket } from 'socket.io';
import { env } from '../config/env';
import { Role } from '../domain/constants';
import { verifyAuthToken } from '../utils/jwt';
import { Rooms, SocketEvents } from './events';

/**
 * Socket.IO gateway.
 *
 * Room strategy:
 *   • `kitchen`          — authenticated kitchen (and admin) staff
 *   • `cashier`          — authenticated cashier (and admin) staff
 *   • `table:<tableId>`  — customers currently on that table (joined anonymously)
 *
 * Customers never authenticate; they may only join the room of the table whose
 * QR token they hold. Staff must present a valid JWT.
 */

let io: SocketServer | null = null;

function staffRoomsFor(role: Role): string[] {
  const rooms: string[] = [];
  if (role === Role.KITCHEN || role === Role.ADMIN) rooms.push(Rooms.kitchen());
  if (role === Role.CASHIER || role === Role.ADMIN) rooms.push(Rooms.cashier());
  return rooms;
}

export function initRealtime(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
  });

  io.on('connection', (socket: Socket) => {
    // Staff may authenticate during the handshake…
    const handshakeToken = (socket.handshake.auth?.token as string | undefined) ?? undefined;
    if (handshakeToken) {
      joinAsStaff(socket, handshakeToken);
    }

    // …or later via an explicit event (used by the SPA after login).
    socket.on(SocketEvents.JOIN_STAFF, (payload: { token?: string }) => {
      if (payload?.token) joinAsStaff(socket, payload.token);
    });

    // Customers announce which table they are at.
    socket.on(SocketEvents.JOIN_TABLE, (payload: { tableId?: string; sessionId?: string }) => {
      if (payload?.tableId) socket.join(Rooms.table(payload.tableId));
      if (payload?.sessionId) socket.join(Rooms.session(payload.sessionId));
    });
  });

  return io;
}

function joinAsStaff(socket: Socket, token: string) {
  try {
    const payload = verifyAuthToken(token);
    for (const room of staffRoomsFor(payload.role)) socket.join(room);
    socket.data.staff = payload;
  } catch {
    // Invalid/expired token: stay unauthenticated, no room access.
  }
}

// ── Broadcast helpers (no-op until initRealtime has run) ────────────────────

function broadcast(rooms: string[], event: string, payload: unknown) {
  if (!io) return;
  let target = io.to(rooms[0]);
  for (let i = 1; i < rooms.length; i += 1) target = target.to(rooms[i]);
  target.emit(event, payload);
}

const staffRooms = () => [Rooms.kitchen(), Rooms.cashier()];

export const realtime = {
  orderNew(tableId: string, payload: unknown) {
    broadcast([...staffRooms(), Rooms.table(tableId)], SocketEvents.ORDER_NEW, payload);
  },
  orderUpdated(tableId: string, payload: unknown) {
    broadcast([...staffRooms(), Rooms.table(tableId)], SocketEvents.ORDER_UPDATED, payload);
  },
  orderItemUpdated(tableId: string, payload: unknown) {
    broadcast([...staffRooms(), Rooms.table(tableId)], SocketEvents.ORDER_ITEM_UPDATED, payload);
  },
  sessionUpdated(tableId: string, payload: unknown) {
    broadcast([...staffRooms(), Rooms.table(tableId)], SocketEvents.SESSION_UPDATED, payload);
  },
  paymentNew(tableId: string, payload: unknown) {
    broadcast([...staffRooms(), Rooms.table(tableId)], SocketEvents.PAYMENT_NEW, payload);
  },
  menuUpdated() {
    broadcast([...staffRooms(), 'tables'], SocketEvents.MENU_UPDATED, { at: Date.now() });
  },
  tablesUpdated() {
    broadcast(staffRooms(), SocketEvents.TABLES_UPDATED, { at: Date.now() });
  },
};

export function getIo(): SocketServer | null {
  return io;
}
