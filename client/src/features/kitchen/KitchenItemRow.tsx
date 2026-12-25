import { StickyNote } from 'lucide-react';
import { StatusPill } from '@/components/StatusPill';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ITEM_STATUS_FLOW, ItemStatus, type OrderItem } from '@/types';

/** Primary action label for the NEXT lifecycle step of each status. */
const ACTION_LABEL: Record<ItemStatus, string> = {
  RECEIVED: 'Accept',
  ACCEPTED: 'Start preparing',
  PREPARING: 'Mark ready',
  READY: 'Mark served',
  SERVED: '',
};

/** Next status in the lifecycle, or null once the item is SERVED. */
function nextItemStatus(status: ItemStatus): ItemStatus | null {
  const idx = ITEM_STATUS_FLOW.indexOf(status);
  if (idx < 0 || idx >= ITEM_STATUS_FLOW.length - 1) return null;
  return ITEM_STATUS_FLOW[idx + 1];
}

export function KitchenItemRow({
  item,
  busy,
  onAdvance,
}: {
  item: OrderItem;
  busy: boolean;
  onAdvance: (itemId: string, next: ItemStatus) => void;
}) {
  const next = nextItemStatus(item.status);

  return (
    <div className="flex flex-wrap items-start gap-3 py-3.5">
      {/* Quantity badge */}
      <span className="mt-0.5 inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-primary/12 px-2 font-display text-sm font-extrabold text-primary">
        ×{item.quantity}
      </span>

      {/* Name, special instructions and current status */}
      <div className="min-w-[9rem] flex-1 space-y-1.5">
        <p
          className={cn(
            'text-lg font-bold leading-tight',
            item.status === ItemStatus.SERVED && 'text-muted-foreground line-through',
          )}
        >
          {item.nameSnapshot}
        </p>

        {item.instructions && (
          <p className="inline-flex items-start gap-1.5 rounded-lg bg-warning/20 px-2.5 py-1 text-sm font-semibold text-warning-foreground">
            <StickyNote className="mt-0.5 h-4 w-4 shrink-0" />
            {item.instructions}
          </p>
        )}

        <div>
          <StatusPill status={item.status} />
        </div>
      </div>

      {/* Advance to the next status (hidden once served) */}
      {next && (
        <Button
          size="md"
          variant={next === ItemStatus.READY || next === ItemStatus.SERVED ? 'success' : 'default'}
          className="ml-auto"
          loading={busy}
          onClick={() => onAdvance(item.id, next)}
        >
          {ACTION_LABEL[item.status]}
        </Button>
      )}
    </div>
  );
}
