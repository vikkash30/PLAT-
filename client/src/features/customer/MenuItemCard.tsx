import { ImageOff, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/utils';
import type { MenuItem } from '@/types';

/**
 * Menu tile. Horizontal on mobile (image left), stacked on sm+ where the grid
 * switches to two columns. Shows a quantity stepper once the item is in the cart.
 */
export function MenuItemCard({
  item,
  currency,
  quantity,
  disabled = false,
  onAdd,
  onDecrement,
}: {
  item: MenuItem;
  currency: string;
  quantity: number;
  disabled?: boolean;
  onAdd: (item: MenuItem) => void;
  onDecrement: (item: MenuItem) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.imageUrl) && !imgFailed;

  return (
    <div className="group flex overflow-hidden rounded-2xl border border-border bg-card shadow-card transition hover:shadow-lg sm:flex-col">
      <div className="relative w-28 shrink-0 overflow-hidden bg-muted sm:aspect-[4/3] sm:w-full">
        {showImage ? (
          <img
            src={item.imageUrl ?? ''}
            alt={item.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-secondary to-muted text-muted-foreground">
            <ImageOff className="h-6 w-6" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-3.5">
        <div className="space-y-1">
          <h3 className="font-display text-sm font-bold leading-snug">{item.name}</h3>
          {item.description && (
            <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-base font-extrabold text-primary">
            {formatMoney(item.price, currency)}
          </span>

          {quantity > 0 ? (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={() => onDecrement(item)}
                aria-label={`Remove one ${item.name}`}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-6 text-center text-sm font-bold">{quantity}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={() => onAdd(item)}
                aria-label={`Add one more ${item.name}`}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" disabled={disabled} onClick={() => onAdd(item)} className="gap-1">
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
