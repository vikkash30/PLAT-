import { CheckCheck, Clock, Flame } from 'lucide-react';
import { StatusPill } from '@/components/StatusPill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn, formatTime, minutesSince, timeAgo } from '@/lib/utils';
import { ItemStatus, type Order } from '@/types';
import { KitchenItemRow } from './KitchenItemRow';

/** Tickets waiting longer than this are flagged as running late. */
const LATE_AFTER_MINUTES = 10;

export function KitchenOrderCard({
  order,
  busyOrder,
  busyItemIds,
  onAcceptOrder,
  onAdvanceItem,
}: {
  order: Order;
  busyOrder: boolean;
  busyItemIds: Set<string>;
  onAcceptOrder: (orderId: string) => void;
  onAdvanceItem: (itemId: string, next: ItemStatus) => void;
}) {
  const isNew = order.status === ItemStatus.RECEIVED;
  const elapsed = minutesSince(order.createdAt);
  const isLate = elapsed >= LATE_AFTER_MINUTES && order.status !== ItemStatus.SERVED;
  const hasReceived = order.items.some((i) => i.status === ItemStatus.RECEIVED);

  return (
    <Card
      className={cn(
        'flex animate-fade-in flex-col overflow-hidden',
        isLate && 'border-warning/50 ring-2 ring-warning/50',
        !isLate && isNew && 'ring-1 ring-primary/30',
      )}
    >
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                #{order.orderNumber}
              </span>
              {isNew && (
                <Badge className="bg-primary text-primary-foreground">NEW</Badge>
              )}
            </div>
            <CardTitle className="text-2xl">Table {order.table?.number ?? '—'}</CardTitle>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              {formatTime(order.createdAt)} · {timeAgo(order.createdAt)}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            <StatusPill status={order.status} />
            {isLate && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning/20 px-2.5 py-1 text-xs font-bold text-warning-foreground">
                <Flame className="h-3.5 w-3.5" />
                {elapsed} min
              </span>
            )}
          </div>
        </div>

        {hasReceived && (
          <Button className="w-full" loading={busyOrder} onClick={() => onAcceptOrder(order.id)}>
            <CheckCheck className="h-4 w-4" />
            Accept order
          </Button>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        <div className="divide-y divide-border">
          {order.items.map((item) => (
            <KitchenItemRow
              key={item.id}
              item={item}
              busy={busyItemIds.has(item.id)}
              onAdvance={onAdvanceItem}
            />
          ))}
        </div>

        {order.notes && (
          <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">Note: </span>
            {order.notes}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
