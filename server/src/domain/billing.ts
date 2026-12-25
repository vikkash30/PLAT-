import type { ItemStatus } from './constants';
import type { Order, OrderItem, Payment } from './types';

/**
 * Pure billing maths — no database, no framework.
 *
 * Kept as a pure function so the exact same rules can be re-used by the
 * customer cart preview, the cashier bill and (later) a Supabase edge function.
 */

export interface BillLine {
  itemId: string;
  orderId: string;
  orderNumber: number;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  status: ItemStatus;
  instructions: string | null;
}

export interface BillTotals {
  itemCount: number;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  paid: number;
  balance: number;
}

export function buildBillLines(orders: Order[]): BillLine[] {
  const lines: BillLine[] = [];
  for (const order of orders) {
    for (const item of order.items ?? []) {
      lines.push({
        itemId: item.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        name: item.nameSnapshot,
        quantity: item.quantity,
        unitPrice: item.priceSnapshot,
        lineTotal: item.priceSnapshot * item.quantity,
        status: item.status,
        instructions: item.instructions,
      });
    }
  }
  return lines;
}

export function computeBill(
  orders: Order[],
  payments: Payment[],
  taxPercent: number,
): BillTotals {
  const lines = buildBillLines(orders);
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const total = subtotal + taxAmount;
  const paid = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);
  return {
    itemCount,
    subtotal,
    taxPercent,
    taxAmount,
    total,
    paid,
    balance: Math.max(total - paid, 0),
  };
}

/** Aggregate status of all items across a set of orders. */
export function aggregateItemStatuses(orders: Order[]): ItemStatus[] {
  return orders.flatMap((o) => (o.items ?? []).map((i: OrderItem) => i.status));
}
