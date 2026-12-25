import { ITEM_STATUS_FLOW, ItemStatus, deriveOrderStatus } from '../domain/constants';
import { badRequest, notFound } from '../domain/errors';
import type { OrderWithRelations } from '../domain/types';
import { orderRepository } from '../repositories/orderRepository';
import { realtime } from '../realtime';

export type KitchenFilter = 'active' | 'received' | 'accepted' | 'preparing' | 'ready' | 'served' | 'all';

const FILTER_STATUSES: Record<KitchenFilter, ItemStatus[] | undefined> = {
  active: [ItemStatus.RECEIVED, ItemStatus.ACCEPTED, ItemStatus.PREPARING, ItemStatus.READY],
  received: [ItemStatus.RECEIVED],
  accepted: [ItemStatus.ACCEPTED],
  preparing: [ItemStatus.PREPARING],
  ready: [ItemStatus.READY],
  served: [ItemStatus.SERVED],
  all: undefined,
};

/**
 * Kitchen Display System operations.
 *
 * Status is tracked per ORDER ITEM (not per order): a three-dish order can have
 * one dish accepted, another preparing and the third ready simultaneously. The
 * aggregate order status is always recomputed from its items after any change.
 */
export const kitchenService = {
  async listOrders(filter: KitchenFilter = 'active'): Promise<OrderWithRelations[]> {
    return orderRepository.listOrders({
      statuses: FILTER_STATUSES[filter] ?? FILTER_STATUSES.active,
      limit: 200,
    });
  },

  /** Moves a single item forward one step in the lifecycle. */
  async setItemStatus(itemId: string, status: ItemStatus): Promise<OrderWithRelations> {
    const item = await orderRepository.findItemById(itemId);
    if (!item) throw notFound('Order item not found');

    const currentIdx = ITEM_STATUS_FLOW.indexOf(item.status);
    const nextIdx = ITEM_STATUS_FLOW.indexOf(status);
    if (nextIdx < 0) throw badRequest(`Unknown status "${status}"`);
    if (nextIdx <= currentIdx) {
      throw badRequest(`Item is already "${item.status}" and cannot move backwards`);
    }

    await orderRepository.updateItemStatus(itemId, status);
    return this.recomputeAndBroadcast(item.orderId, { itemId, status });
  },

  /** Convenience: accept every not-yet-accepted item in an order. */
  async acceptOrder(orderId: string): Promise<OrderWithRelations> {
    const order = await orderRepository.findById(orderId);
    if (!order) throw notFound('Order not found');

    const pending = order.items.filter((i) => i.status === ItemStatus.RECEIVED);
    for (const item of pending) {
      await orderRepository.updateItemStatus(item.id, ItemStatus.ACCEPTED);
    }
    return this.recomputeAndBroadcast(orderId, { acceptedAll: true });
  },

  /** Recomputes the aggregate order status from its items and emits events. */
  async recomputeAndBroadcast(orderId: string, meta: Record<string, unknown>) {
    const items = await orderRepository.listItemsByOrderId(orderId);
    const orderStatus = deriveOrderStatus(items.map((i) => i.status));
    await orderRepository.updateStatus(orderId, orderStatus);

    const order = await orderRepository.findById(orderId);
    if (!order) throw notFound('Order not found');

    realtime.orderItemUpdated(order.tableId, { orderId, order, ...meta });
    realtime.orderUpdated(order.tableId, order);
    return order;
  },
};
