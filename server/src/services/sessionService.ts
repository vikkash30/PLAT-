import { env } from '../config/env';
import { computeBill, type BillTotals } from '../domain/billing';
import { SessionStatus } from '../domain/constants';
import { notFound } from '../domain/errors';
import type { OrderWithRelations, Payment, RestaurantTable, TableSession } from '../domain/types';
import { orderRepository } from '../repositories/orderRepository';
import { paymentRepository } from '../repositories/paymentRepository';
import { sessionRepository } from '../repositories/sessionRepository';

export interface SessionDetail {
  session: TableSession;
  table: RestaurantTable;
  orders: OrderWithRelations[];
  payments: Payment[];
  totals: BillTotals;
}

/**
 * Table sessions. A session is the bill-consolidation boundary: every order a
 * group places during their visit belongs to one session, and the whole session
 * is settled with a single consolidated bill.
 */
export const sessionService = {
  /** Returns the table's current OPEN session, creating one on first scan. */
  async openOrGet(tableId: string): Promise<TableSession> {
    const existing = await sessionRepository.findOpenByTableId(tableId);
    if (existing) return existing;
    return sessionRepository.create(tableId);
  },

  async getDetail(sessionId: string): Promise<SessionDetail> {
    const session = await sessionRepository.findByIdWithTable(sessionId);
    if (!session) throw notFound('Table session not found');

    const [orders, payments] = await Promise.all([
      orderRepository.listBySessionId(sessionId),
      paymentRepository.listBySessionId(sessionId),
    ]);

    const { table, ...sessionOnly } = session;
    return {
      session: sessionOnly as TableSession,
      table,
      orders,
      payments,
      totals: computeBill(orders, payments, env.taxPercent),
    };
  },

  async getCurrentForTable(tableId: string): Promise<SessionDetail> {
    const session = await this.openOrGet(tableId);
    return this.getDetail(session.id);
  },

  async listByStatus(status: (typeof SessionStatus)[keyof typeof SessionStatus]): Promise<TableSession[]> {
    return sessionRepository.listByStatus(status);
  },
};
