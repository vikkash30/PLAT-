import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { MenuItem } from '@/types';
import { dishForItem, imageFor } from './foodModels';

/**
 * Reusable food thumbnail for the customer portal. Resolves the item's photo
 * through `imageFor` (real backend uploads or shipped local photography),
 * shows a dark shimmer while loading and degrades to an on-brand gradient
 * panel — never a broken-image icon or empty white box.
 */
export function FoodImage({
  item,
  categoryName,
  className,
  imgClassName,
  eager = false,
}: {
  item: Pick<MenuItem, 'name' | 'imageUrl'>;
  categoryName?: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const accent = dishForItem(item, categoryName).accent;

  return (
    <div className={cn('relative overflow-hidden bg-[#0A0E0B]', className)}>
      {!loaded && !failed && (
        <div
          aria-hidden
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent"
        />
      )}
      {failed ? (
        <div
          className="flex h-full w-full items-center justify-center px-4 text-center"
          style={{
            background: `linear-gradient(150deg, ${accent}30, #0A0E0B 75%)`,
          }}
        >
          <span className="font-display text-sm font-bold text-white/85">{item.name}</span>
        </div>
      ) : (
        <img
          src={imageFor(item)}
          alt={item.name}
          loading={eager ? 'eager' : 'lazy'}
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-500',
            loaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      )}
    </div>
  );
}
