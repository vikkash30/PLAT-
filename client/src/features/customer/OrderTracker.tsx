import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ItemStatusTracker } from '@/components/ItemStatusTracker';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState } from '@/components/ui/empty-state';
import { cn, formatMoney, formatTime, timeAgo } from '@/lib/utils';
import { ItemStatus, type Order } from '@/types';
import { ItemInstructions } from './ItemInstructions';

/**
 * Full order history for the current table session, newest first. Every item
 * shows its live status pill and the 5-step tracker; live orders start expanded
 * and any order can be toggled to reveal the full tracker on small screens.
 */
export function OrderTracker({ orders, currency }: { orders: Order[]; currency: string }) {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        description="Once you place an order it will appear here, updating live as the kitchen prepares it."
      />
    );
  }

  const sorted = [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <div className="space-y-4">
      {sorted.map((order) => {
        const active = order.status !== ItemStatus.SERVED;
        const expanded = overrides[order.id] ?? active;

        return (
          <div
            key={order.id}
            className={cn(
              'overflow-hidden rounded-2xl border bg-card shadow-card',
              active ? 'border-primary/30' : 'border-border',
            )}
          >
            <button
              type="button"
              onClick={() => setOverrides((o) => ({ ...o, [order.id]: !expanded }))}
              className="flex w-full items-center justify-between gap-3 p-4 text-left"
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold">Order #{order.orderNumber}</p>
                <p className="text-xs text-muted-foreground">
                  {formatTime(order.createdAt)} · {timeAgo(order.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill status={order.status} />
                <ChevronDown
                  className={cn('h-4 w-4 text-muted-foreground transition', expanded && 'rotate-180')}
                />
              </div>
            </button>

            <div className="space-y-4 border-t border-border p-4">
              {order.items.map((item) => (
                <div key={item.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-2.5">
                      <span className="mt-0.5 flex h-6 min-w-[1.5rem] shrink-0 items-center justify-center rounded-md bg-muted px-1.5 text-xs font-bold">
                        {item.quantity}×
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug">{item.nameSnapshot}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatMoney(item.priceSnapshot, currency)} each
                        </p>
                        <ItemInstructions text={item.instructions} />
                      </div>
                    </div>
                    <StatusPill status={item.status} />
                  </div>

                  {expanded ? (
                    <ItemStatusTracker status={item.status} />
                  ) : (
                    <>
                      <ItemStatusTracker status={item.status} compact className="sm:hidden" />
                      <ItemStatusTracker status={item.status} className="hidden sm:block" />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
