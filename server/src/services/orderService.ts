import { ItemStatus, SessionStatus } from '../domain/constants';
import { badRequest, conflict, notFound } from '../domain/errors';
import type { OrderWithRelations } from '../domain/types';
import { menuRepository } from '../repositories/menuRepository';
import { orderRepository } from '../repositories/orderRepository';
import { sessionRepository } from '../repositories/sessionRepository';
import { realtime } from '../realtime';
import { generateClientToken } from '../utils/ids';

export interface PlaceOrderItemInput {
  menuItemId: string;
  quantity: number;
  instructions?: string | null;
}

export interface PlaceOrderInput {
  sessionId: string;
  items: PlaceOrderItemInput[];
  notes?: string | null;
  /** Optional idempotency key supplied by the client to prevent duplicates. */
  clientToken?: string;
}

const MAX_QTY_PER_ITEM = 50;
const MAX_INSTRUCTIONS = 300;

/** Merges repeated lines for the same dish + instructions into one line. */
function normaliseItems(items: PlaceOrderItemInput[]): PlaceOrderItemInput[] {
  const map = new Map<string, PlaceOrderItemInput>();
  for (const raw of items) {
    const key = `${raw.menuItemId}::${(raw.instructions ?? '').trim()}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity += raw.quantity;
    } else {
      map.set(key, { ...raw, instructions: raw.instructions?.trim() || null });
    }
  }
  return [...map.values()];
}

/**
 * Order placement. All money and availability is resolved server-side from the
 * database — client-sent prices are never trusted.
 */
export const orderService = {
  async placeOrder(input: PlaceOrderInput): Promise<OrderWithRelations> {
    // 1) Idempotency: a retried submission returns the original order.
    if (input.clientToken) {
      const existing = await orderRepository.findByClientToken(input.clientToken);
      if (existing) return existing;
    }

    // 2) The session must exist and still be open.
    const session = await sessionRepository.findById(input.sessionId);
    if (!session) throw notFound('Table session not found');
    if (session.status !== SessionStatus.OPEN) {
      throw conflict('This table session is already closed. Please ask staff to reopen it.');
    }

    // 3) Validate + normalise the cart.
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw badRequest('Your cart is empty');
    }
    const items = normaliseItems(input.items);
    for (const item of items) {
      if (!item.menuItemId) throw badRequest('Every cart line needs a menu item');
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw badRequest('Item quantities must be positive whole numbers');
      }
      if (item.quantity > MAX_QTY_PER_ITEM) {
        throw badRequest(`Cannot order more than ${MAX_QTY_PER_ITEM} of a single item`);
      }
    }

    // 4) Resolve authoritative prices/availability from the menu.
    const menuItems = await menuRepository.findItemsByIds(items.map((i) => i.menuItemId));
    const byId = new Map(menuItems.map((m) => [m.id, m]));

    const unavailable: string[] = [];
    let subtotal = 0;
    const orderItems = items.map((line) => {
      const menuItem = byId.get(line.menuItemId);
      if (!menuItem) throw badRequest('An item in your cart is no longer on the menu');
      if (!menuItem.isAvailable) unavailable.push(menuItem.name);
      subtotal += menuItem.price * line.quantity;
      return {
        menuItemId: menuItem.id,
        nameSnapshot: menuItem.name,
        priceSnapshot: menuItem.price,
        quantity: line.quantity,
        instructions: line.instructions ? line.instructions.slice(0, MAX_INSTRUCTIONS) : null,
        status: ItemStatus.RECEIVED,
      };
    });

    if (unavailable.length > 0) {
      throw conflict(`Sorry, these items just became unavailable: ${unavailable.join(', ')}`);
    }

    // 5) Persist and broadcast.
    const orderNumber = await orderRepository.nextOrderNumber();
    const order = await orderRepository.create(
      {
        sessionId: session.id,
        tableId: session.tableId,
        clientToken: input.clientToken || generateClientToken(),
        notes: input.notes?.slice(0, MAX_INSTRUCTIONS) ?? null,
        subtotal,
        items: orderItems,
      },
      orderNumber,
    );

    realtime.orderNew(order.tableId, order);
    return order;
  },
};
