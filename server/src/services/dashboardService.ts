import { ItemStatus, SessionStatus } from '../domain/constants';
import { orderRepository } from '../repositories/orderRepository';
import { paymentRepository } from '../repositories/paymentRepository';
import { tableRepository } from '../repositories/tableRepository';
import { billingService } from './billingService';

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

export interface DashboardStats {
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  ongoingOrders: number;
  completedOrdersToday: number;
  pendingPayments: number;
  todaySales: number;
}

/** Read-only aggregates powering the cashier dashboard. */
export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    const from = startOfToday();
    const to = endOfToday();

    const [totalTables, activeTables, ongoingOrders, completedOrdersToday, todaySales] =
      await Promise.all([
        tableRepository.countActive(),
        billingService.listActiveTables(),
        orderRepository.count({
          sessionStatus: SessionStatus.OPEN,
          statuses: [ItemStatus.RECEIVED, ItemStatus.ACCEPTED, ItemStatus.PREPARING, ItemStatus.READY],
        }),
        orderRepository.count({ statuses: [ItemStatus.SERVED], from, to }),
        paymentRepository.sumPaid({ from, to }),
      ]);

    const billedTables = activeTables.filter((t) => t.orders.length > 0);
    const pendingPayments = billedTables.filter((t) => t.totals.balance > 0).length;

    return {
      totalTables,
      occupiedTables: billedTables.length,
      freeTables: Math.max(totalTables - billedTables.length, 0),
      ongoingOrders,
      completedOrdersToday,
      pendingPayments,
      todaySales,
    };
  },
};
