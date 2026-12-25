import { prisma } from '../db/prisma';
import type { PaymentMethod } from '../domain/constants';
import type { Payment } from '../domain/types';

/** Data-access for payments. */

export interface CreatePaymentInput {
  sessionId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string | null;
}

export const paymentRepository = {
  async create(input: CreatePaymentInput): Promise<Payment> {
    return prisma.payment.create({ data: input }) as unknown as Promise<Payment>;
  },

  async listBySessionId(sessionId: string): Promise<Payment[]> {
    return prisma.payment.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
    }) as unknown as Promise<Payment[]>;
  },

  async list(opts: { from?: Date; to?: Date; limit?: number } = {}): Promise<Payment[]> {
    const { from, to, limit } = opts;
    return prisma.payment.findMany({
      where: {
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }) as unknown as Promise<Payment[]>;
  },

  /** Sum of paid amounts in a window (used for "today's sales"). */
  async sumPaid(opts: { from?: Date; to?: Date } = {}): Promise<number> {
    const { from, to } = opts;
    const agg = await prisma.payment.aggregate({
      _sum: { amount: true },
      where: {
        status: 'PAID',
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
    });
    return agg._sum.amount ?? 0;
  },
};
