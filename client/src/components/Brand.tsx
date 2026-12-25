import { UtensilsCrossed } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Brand({
  name,
  className,
  subtitle,
}: {
  name: string;
  className?: string;
  subtitle?: ReactNode;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
        <UtensilsCrossed className="h-5 w-5" />
      </span>
      <div className="leading-tight">
        <p className="font-display text-base font-extrabold tracking-tight">{name}</p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}
