import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ITEM_STATUS_FLOW, STATUS_SHORT, type ItemStatus } from '@/types';

/**
 * Visual 5-step progress tracker for a single order item:
 * Order Received → Accepted → Preparing → Ready → Served
 */
export function ItemStatusTracker({
  status,
  compact = false,
  className,
}: {
  status: ItemStatus;
  compact?: boolean;
  className?: string;
}) {
  const currentIndex = ITEM_STATUS_FLOW.indexOf(status);

  if (compact) {
    return (
      <div className={cn('flex items-center gap-1', className)} aria-label={`Status: ${STATUS_SHORT[status]}`}>
        {ITEM_STATUS_FLOW.map((step, i) => (
          <span
            key={step}
            title={STATUS_SHORT[step]}
            className={cn(
              'h-1.5 rounded-full transition-all',
              i <= currentIndex ? 'bg-primary' : 'bg-border',
              i === currentIndex ? 'w-6' : 'w-3',
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <ol className={cn('flex items-start justify-between gap-1', className)}>
      {ITEM_STATUS_FLOW.map((step, i) => {
        const reached = i <= currentIndex;
        const active = i === currentIndex;
        return (
          <li key={step} className="flex flex-1 flex-col items-center gap-1.5 text-center">
            <div className="flex w-full items-center">
              <span
                className={cn(
                  'h-0.5 flex-1 rounded',
                  i === 0 ? 'bg-transparent' : reached ? 'bg-primary' : 'bg-border',
                )}
              />
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition',
                  reached ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                  active && 'ring-4 ring-primary/20 animate-pulse-ring',
                )}
              >
                {i < currentIndex ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  'h-0.5 flex-1 rounded',
                  i === ITEM_STATUS_FLOW.length - 1 ? 'bg-transparent' : reached ? 'bg-primary' : 'bg-border',
                )}
              />
            </div>
            <span
              className={cn(
                'text-[10px] font-semibold leading-tight',
                active ? 'text-primary' : reached ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {STATUS_SHORT[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
