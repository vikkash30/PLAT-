import { prisma } from '../db/prisma';
import type { ItemStatus, SessionStatus } from '../domain/constants';
import type { Order, OrderItem, OrderWithRelations } from '../domain/types';

/** Data-access for orders and their items. */

export interface NewOrderItemInput {
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number;
  quantity: number;
  instructions?: string | null;
  status: ItemStatus;
}

export interface CreateOrderInput {
  sessionId: string;
  tableId: string;
  clientToken: string;
  notes?: string | null;
  subtotal: number;
  items: NewOrderItemInput[];
}

const ORDER_INCLUDE = {
  items: { orderBy: { createdAt: 'asc' as const } },
  table: true,
};

export const orderRepository = {
  /** Next human-friendly order number (global sequence, DB-agnostic). */
  async nextOrderNumber(): Promise<number> {
    const agg = await prisma.order.aggregate({ _max: { orderNumber: true } });
    return (agg._max.orderNumber ?? 1000) + 1;
  },

  async create(input: CreateOrderInput, orderNumber: number): Promise<OrderWithRelations> {
    return prisma.order.create({
      data: {
        sessionId: input.sessionId,
        tableId: input.tableId,
        clientToken: input.clientToken,
        orderNumber,
        subtotal: input.subtotal,
        notes: input.notes ?? null,
        items: { create: input.items },
      },
      include: ORDER_INCLUDE,
    }) as unknown as Promise<OrderWithRelations>;
  },

  async findByClientToken(clientToken: string): Promise<OrderWithRelations | null> {
    return prisma.order.findUnique({
      where: { clientToken },
      include: ORDER_INCLUDE,
    }) as unknown as Promise<OrderWithRelations | null>;
  },

  async findById(id: string): Promise<OrderWithRelations | null> {
    return prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    }) as unknown as Promise<OrderWithRelations | null>;
  },

  async listBySessionId(sessionId: string): Promise<OrderWithRelations[]> {
    return prisma.order.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
      include: ORDER_INCLUDE,
    }) as unknown as Promise<OrderWithRelations[]>;
  },

  /** Generic order listing used by kitchen + cashier views. */
  async listOrders(
    opts: {
      sessionId?: string;
      tableId?: string;
      sessionStatus?: SessionStatus;
      statuses?: ItemStatus[];
      from?: Date;
      to?: Date;
      limit?: number;
    } = {},
  ): Promise<OrderWithRelations[]> {
    const { sessionId, tableId, sessionStatus, statuses, from, to, limit } = opts;
    return prisma.order.findMany({
      where: {
        ...(sessionId ? { sessionId } : {}),
        ...(tableId ? { tableId } : {}),
        ...(statuses && statuses.length ? { status: { in: statuses } } : {}),
        ...(sessionStatus ? { session: { status: sessionStatus } } : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: ORDER_INCLUDE,
    }) as unknown as Promise<OrderWithRelations[]>;
  },

  async updateStatus(orderId: string, status: ItemStatus): Promise<Order> {
    return prisma.order.update({ where: { id: orderId }, data: { status } }) as unknown as Promise<Order>;
  },

  async findItemById(itemId: string): Promise<(OrderItem & { order: Order }) | null> {
    return prisma.orderItem.findUnique({
      where: { id: itemId },
      include: { order: true },
    }) as unknown as Promise<(OrderItem & { order: Order }) | null>;
  },

  async updateItemStatus(itemId: string, status: ItemStatus): Promise<OrderItem> {
    return prisma.orderItem.update({
      where: { id: itemId },
      data: { status },
    }) as unknown as Promise<OrderItem>;
  },

  async listItemsByOrderId(orderId: string): Promise<OrderItem[]> {
    return prisma.orderItem.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
    }) as unknown as Promise<OrderItem[]>;
  },

  async count(opts: { sessionStatus?: SessionStatus; statuses?: ItemStatus[]; from?: Date; to?: Date } = {}): Promise<number> {
    const { sessionStatus, statuses, from, to } = opts;
    return prisma.order.count({
      where: {
        ...(statuses && statuses.length ? { status: { in: statuses } } : {}),
        ...(sessionStatus ? { session: { status: sessionStatus } } : {}),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
    });
  },
};
