/**
 * Centralised domain vocabulary.
 *
 * These string unions are the single source of truth for "enum-like" values.
 * SQLite has no native enums, so the values live here instead of in the schema.
 * Business logic and repositories must only ever use these constants — never
 * ad-hoc string literals — so the model stays portable to PostgreSQL.
 */

export const Role = {
  ADMIN: 'ADMIN',
  KITCHEN: 'KITCHEN',
  CASHIER: 'CASHIER',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/**
 * Item-level order lifecycle. Mandatory to be tracked per order item.
 */
export const ItemStatus = {
  RECEIVED: 'RECEIVED',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  SERVED: 'SERVED',
} as const;
export type ItemStatus = (typeof ItemStatus)[keyof typeof ItemStatus];

export const ITEM_STATUS_FLOW: ItemStatus[] = [
  ItemStatus.RECEIVED,
  ItemStatus.ACCEPTED,
  ItemStatus.PREPARING,
  ItemStatus.READY,
  ItemStatus.SERVED,
];

/** Kitchen can only move an item forward one step (no arbitrary jumps). */
export function nextItemStatus(status: ItemStatus): ItemStatus | null {
  const idx = ITEM_STATUS_FLOW.indexOf(status);
  if (idx < 0 || idx === ITEM_STATUS_FLOW.length - 1) return null;
  return ITEM_STATUS_FLOW[idx + 1];
}

export const SessionStatus = {
  OPEN: 'OPEN',
  PAID: 'PAID',
  CLOSED: 'CLOSED',
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const PaymentMethod = {
  CASH: 'CASH',
  UPI: 'UPI',
  CARD: 'CARD',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = {
  PAID: 'PAID',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

/**
 * Derives the aggregate order status from its items: the order is only as far
 * along as its least-advanced item (so nothing is "Served" until all items are).
 */
export function deriveOrderStatus(statuses: ItemStatus[]): ItemStatus {
  if (statuses.length === 0) return ItemStatus.RECEIVED;
  let minIdx = ITEM_STATUS_FLOW.length - 1;
  for (const s of statuses) {
    const idx = ITEM_STATUS_FLOW.indexOf(s);
    if (idx >= 0 && idx < minIdx) minIdx = idx;
  }
  return ITEM_STATUS_FLOW[minIdx];
}
