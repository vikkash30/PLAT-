import { Bell, ChefHat, CheckCircle2, CookingPot, Utensils } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STATUS_SHORT, type ItemStatus } from '@/types';

const CONFIG: Record<
  ItemStatus,
  { icon: typeof Bell; classes: string; dot: string }
> = {
  RECEIVED: { icon: Bell, classes: 'bg-slate-500/12 text-slate-600 dark:text-slate-300', dot: 'bg-slate-500' },
  ACCEPTED: { icon: CheckCircle2, classes: 'bg-info/12 text-info', dot: 'bg-info' },
  PREPARING: { icon: CookingPot, classes: 'bg-warning/18 text-warning-foreground', dot: 'bg-warning' },
  READY: { icon: Utensils, classes: 'bg-success/15 text-success', dot: 'bg-success' },
  SERVED: { icon: ChefHat, classes: 'bg-primary/12 text-primary', dot: 'bg-primary' },
};

export function StatusPill({
  status,
  showIcon = true,
  className,
}: {
  status: ItemStatus;
  showIcon?: boolean;
  className?: string;
}) {
  const cfg = CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        cfg.classes,
        className,
      )}
    >
      {showIcon && <Icon className="h-3.5 w-3.5" />}
      {STATUS_SHORT[status]}
    </span>
  );
}

export const STATUS_DOT: Record<ItemStatus, string> = Object.fromEntries(
  Object.entries(CONFIG).map(([k, v]) => [k, v.dot]),
) as Record<ItemStatus, string>;
