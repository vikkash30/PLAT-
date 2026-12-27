import { motion } from 'framer-motion';
import { ChevronRight, ReceiptText } from 'lucide-react';
import { useMemo } from 'react';
import { StatusPill } from '@/components/StatusPill';
import { Badge } from '@/components/ui/badge';
import { cn, timeAgo } from '@/lib/utils';
import { ITEM_STATUS_FLOW, ItemStatus, STATUS_SHORT, type Order } from '@/types';
import { OrderTracker } from '../OrderTracker';

/**
 * Live order tracking. An animated status bar highlights the active ticket's
 * real backend status, then the full per-item history is rendered below. Every
 * update arrives over the existing Socket.IO connection.
 */
export function OrderTracking({ orders, currency }: { orders: Order[]; currency: string }) {
  const activeOrder = useMemo(
    () => [...orders].reverse().find((o) => o.status !== ItemStatus.SERVED),
    [orders],
  );

  const stageIndex = activeOrder ? ITEM_STATUS_FLOW.indexOf(activeOrder.status) : 0;
  const progress = (stageIndex / (ITEM_STATUS_FLOW.length - 1)) * 100;

  return (
    <section id="orders" className="scroll-mt-20 bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-4xl space-y-6 px-5">
        <div className="flex items-center gap-2">
          <ReceiptText className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Your orders
          </h2>
          {orders.length > 0 && <Badge variant="secondary">{orders.length}</Badge>}
        </div>

        {activeOrder && (
          <div className="overflow-hidden rounded-3xl border border-primary/25 bg-card/70 p-5 shadow-[0_30px_80px_-50px_rgba(32,214,107,0.8)] backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-extrabold">Order #{activeOrder.orderNumber}</p>
                <p className="text-xs text-muted-foreground">
                  Placed {timeAgo(activeOrder.createdAt)}
                </p>
              </div>
              <StatusPill status={activeOrder.status} />
            </div>

            <div className="mt-5">
              <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(progress, 6)}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between">
                {ITEM_STATUS_FLOW.map((stage, i) => {
                  const reached = i <= stageIndex;
                  const active = i === stageIndex;
                  return (
                    <div key={stage} className="flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          'h-2.5 w-2.5 rounded-full transition',
                          reached ? 'bg-primary' : 'bg-border',
                          active && 'ring-4 ring-primary/20',
                        )}
                      />
                      <span
                        className={cn(
                          'text-[10px] font-semibold',
                          active ? 'text-primary' : reached ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {STATUS_SHORT[stage]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-4 flex items-center gap-1 text-xs text-muted-foreground">
              <ChevronRight className="h-3.5 w-3.5" />
              This updates automatically as the kitchen works through your order.
            </p>
          </div>
        )}

        <OrderTracker orders={orders} currency={currency} />
      </div>
    </section>
  );
}
