import { env } from '../config/env';
import { computeBill, type BillTotals } from '../domain/billing';
import { PaymentMethod, SessionStatus } from '../domain/constants';
import type { PaymentMethod as PaymentMethodType } from '../domain/constants';
import { conflict, notFound } from '../domain/errors';
import type { OrderWithRelations, Payment, RestaurantTable, TableSession } from '../domain/types';
import { orderRepository } from '../repositories/orderRepository';
import { paymentRepository } from '../repositories/paymentRepository';
import { sessionRepository } from '../repositories/sessionRepository';
import { realtime } from '../realtime';
import { generateBillReference } from '../utils/ids';
import { sessionService } from './sessionService';

export interface ActiveTableSummary {
  session: TableSession;
  table: RestaurantTable;
  orders: OrderWithRelations[];
  totals: BillTotals;
}

export interface BillView extends ActiveTableSummary {
  payments: Payment[];
  /** Present only when a UPI VPA is configured — reserved for dynamic UPI QR. */
  upi: { vpa: string; payeeName: string; uri: string } | null;
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday(): Date {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Billing & settlement: consolidated bills, payments and session closing. */
export const billingService = {
  /** All currently OPEN sessions that have at least one order, with totals. */
  async listActiveTables(): Promise<ActiveTableSummary[]> {
    const sessions = await sessionRepository.listByStatus(SessionStatus.OPEN);
    if (sessions.length === 0) return [];

    const orders = await orderRepository.listOrders({ sessionStatus: SessionStatus.OPEN });
    const bySession = new Map<string, OrderWithRelations[]>();
    for (const order of orders) {
      const list = bySession.get(order.sessionId) ?? [];
      list.push(order);
      bySession.set(order.sessionId, list);
    }

    return sessions.map((withTable) => {
      const { table, ...session } = withTable;
      const sessionOrders = bySession.get(session.id) ?? [];
      return {
        session,
        table,
        orders: sessionOrders,
        totals: computeBill(sessionOrders, [], env.taxPercent),
      };
    });
  },

  buildUpiIntent(total: number, label: string): { vpa: string; payeeName: string; uri: string } | null {
    if (!env.upiVpa) return null;
    const params = new URLSearchParams({
      pa: env.upiVpa,
      pn: env.upiPayeeName,
      am: (total / 100).toFixed(2),
      cu: env.currency,
      tn: label,
    });
    return { vpa: env.upiVpa, payeeName: env.upiPayeeName, uri: `upi://pay?${params.toString()}` };
  },

  /** Consolidated bill for a table session (all orders during the visit). */
  async getBill(sessionId: string): Promise<BillView> {
    const detail = await sessionService.getDetail(sessionId);
    return {
      session: detail.session,
      table: detail.table,
      orders: detail.orders,
      payments: detail.payments,
      totals: detail.totals,
      upi: this.buildUpiIntent(detail.totals.total, `Table ${detail.table.number} · ${detail.session.id.slice(0, 6)}`),
    };
  },

  async markPaid(sessionId: string, method: PaymentMethodType): Promise<BillView> {
    if (!Object.values(PaymentMethod).includes(method)) {
      throw conflict('Unsupported payment method');
    }
    const detail = await sessionService.getDetail(sessionId);
    if (detail.session.status === SessionStatus.CLOSED) throw conflict('This session is already closed');
    if (detail.orders.length === 0) throw conflict('There are no orders to bill for this session');
    if (detail.totals.balance <= 0) throw conflict('This bill has already been paid');

    const payment = await paymentRepository.create({
      sessionId,
      amount: detail.totals.balance,
      method,
      reference: generateBillReference(),
    });

    await sessionRepository.updateStatus(sessionId, SessionStatus.PAID);
    realtime.paymentNew(detail.table.id, { payment, sessionId });
    realtime.sessionUpdated(detail.table.id, { sessionId, status: SessionStatus.PAID });

    return this.getBill(sessionId);
  },

  async closeSession(sessionId: string): Promise<BillView> {
    const session = await sessionRepository.findById(sessionId);
    if (!session) throw notFound('Table session not found');
    if (session.status === SessionStatus.CLOSED) throw conflict('This session is already closed');
    if (session.status !== SessionStatus.PAID) {
      throw conflict('Mark the bill as paid before closing the session');
    }

    await sessionRepository.updateStatus(sessionId, SessionStatus.CLOSED, new Date());
    realtime.sessionUpdated(session.tableId, { sessionId, status: SessionStatus.CLOSED });
    return this.getBill(sessionId);
  },

  /** Payment history for today (extendable to arbitrary ranges). */
  async paymentHistory(): Promise<{ payments: Payment[]; total: number; from: Date; to: Date }> {
    const from = startOfToday();
    const to = endOfToday();
    const [payments, total] = await Promise.all([
      paymentRepository.list({ from, to }),
      paymentRepository.sumPaid({ from, to }),
    ]);
    return { payments, total, from, to };
  },
};
