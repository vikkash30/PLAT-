/**
 * Realtime event catalogue shared (by convention) with the frontend.
 * Keeping the names in one place avoids typo-driven "silent" realtime bugs.
 */
export const SocketEvents = {
  // server → clients
  ORDER_NEW: 'order:new',
  ORDER_UPDATED: 'order:updated',
  ORDER_ITEM_UPDATED: 'order:itemUpdated',
  SESSION_UPDATED: 'session:updated',
  PAYMENT_NEW: 'payment:new',
  MENU_UPDATED: 'menu:updated',
  TABLES_UPDATED: 'tables:updated',
  // client → server
  JOIN_TABLE: 'join:table',
  JOIN_STAFF: 'join:staff',
} as const;

export const Rooms = {
  kitchen: () => 'kitchen',
  cashier: () => 'cashier',
  table: (tableId: string) => `table:${tableId}`,
  session: (sessionId: string) => `session:${sessionId}`,
};
