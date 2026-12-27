import { motion } from 'framer-motion';
import { Layers, Minus, Plus, Search, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { cn, formatMoney } from '@/lib/utils';
import type { MenuCategory, MenuItem } from '@/types';
import { FoodImage } from '../food/FoodImage';

export type MenuCategoryWithItems = MenuCategory & { items: MenuItem[] };

function FoodCard({
  item,
  categoryName,
  currency,
  quantity,
  disabled,
  onOpen,
  onAdd,
  onDecrement,
  index,
}: {
  item: MenuItem;
  categoryName: string;
  currency: string;
  quantity: number;
  disabled: boolean;
  onOpen: () => void;
  onAdd: (el: HTMLElement | null) => void;
  onDecrement: () => void;
  index: number;
}) {
  const unavailable = !item.isAvailable;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.3) }}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-card/70 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.9)] backdrop-blur transition duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_30px_70px_-40px_rgba(32,214,107,0.7)]"
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-muted text-left"
        aria-label={`Inspect ${item.name}`}
      >
        <FoodImage
          item={item}
          categoryName={categoryName}
          className="h-full w-full transition duration-[600ms] group-hover:scale-110"
        />

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <span className="absolute bottom-3 left-3 rounded-full bg-primary px-3 py-1 font-display text-sm font-extrabold text-primary-foreground shadow-lg">
          {formatMoney(item.price, currency)}
        </span>
        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white/90 opacity-0 backdrop-blur transition group-hover:opacity-100">
          <Layers className="h-3 w-3" /> Inspect
        </span>
        {unavailable && (
          <span className="absolute left-3 top-3">
            <Badge variant="destructive">Sold out</Badge>
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <h3 className="font-display text-base font-extrabold leading-snug tracking-tight text-foreground">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={onOpen}
            className="text-xs font-semibold text-primary transition hover:opacity-75"
          >
            View details
          </button>

          {quantity > 0 ? (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={onDecrement}
                aria-label={`Remove one ${item.name}`}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-6 text-center text-sm font-bold">{quantity}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={(e) => onAdd(e.currentTarget)}
                aria-label={`Add one more ${item.name}`}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              className="gap-1"
              disabled={disabled || unavailable}
              onClick={(e) => onAdd(e.currentTarget)}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

/**
 * Immersive food catalogue built from the live menu. Category pills and search
 * filter the real backend data; every card shows a real dish photo and tapping
 * it opens the interactive inspection view.
 */
export function FoodCatalog({
  categories,
  currency,
  orderingLocked,
  qtyByItem,
  onOpen,
  onAdd,
  onDecrement,
}: {
  categories: MenuCategoryWithItems[];
  currency: string;
  orderingLocked: boolean;
  qtyByItem: Record<string, number>;
  onOpen: (item: MenuItem, categoryName: string) => void;
  onAdd: (item: MenuItem, el: HTMLElement | null) => void;
  onDecrement: (item: MenuItem) => void;
}) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.items.length > 0),
    [categories],
  );

  const q = query.trim().toLowerCase();

  // Search spans the whole menu; the category pills narrow a browse.
  const results = useMemo(() => {
    const source =
      activeCategory === 'all'
        ? visibleCategories
        : visibleCategories.filter((c) => c.id === activeCategory);
    return source
      .map((c) => ({
        category: c,
        items: q
          ? c.items.filter(
              (i) =>
                i.name.toLowerCase().includes(q) ||
                (i.description ?? '').toLowerCase().includes(q),
            )
          : c.items,
      }))
      .filter((group) => group.items.length > 0);
  }, [visibleCategories, activeCategory, q]);

  const resultCount = results.reduce((n, g) => n + g.items.length, 0);

  return (
    <section id="menu" className="scroll-mt-20 bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-[0.24em] text-[color:var(--accent)]">
              The menu
            </span>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Crafted to share
            </h2>
          </div>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9 pr-9"
              placeholder="Search dishes…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search the menu"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition hover:bg-muted"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1">
          <CategoryPill active={activeCategory === 'all'} onClick={() => setActiveCategory('all')}>
            All dishes
          </CategoryPill>
          {visibleCategories.map((c) => (
            <CategoryPill
              key={c.id}
              active={activeCategory === c.id}
              onClick={() => setActiveCategory(c.id)}
            >
              {c.name}
            </CategoryPill>
          ))}
        </div>

        {resultCount === 0 ? (
          <EmptyState
            className="mt-8"
            title="No dishes found"
            description={q ? `Nothing matches “${query}”. Try another search.` : 'This section is empty right now.'}
          />
        ) : (
          <div className="mt-9 space-y-12">
            {results.map((group) => (
              <div key={group.category.id} className="space-y-4">
                <div className="flex items-baseline gap-3">
                  <h3 className="font-display text-xl font-extrabold tracking-tight text-foreground">
                    {group.category.name}
                  </h3>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {group.items.length} {group.items.length === 1 ? 'dish' : 'dishes'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item, i) => (
                    <FoodCard
                      key={item.id}
                      item={item}
                      categoryName={group.category.name}
                      currency={currency}
                      quantity={qtyByItem[item.id] ?? 0}
                      disabled={orderingLocked}
                      index={i}
                      onOpen={() => onOpen(item, group.category.name)}
                      onAdd={(el) => onAdd(item, el)}
                      onDecrement={() => onDecrement(item)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CategoryPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold backdrop-blur transition',
        active
          ? 'border-primary/50 bg-primary text-primary-foreground shadow-[0_10px_30px_-14px_rgba(32,214,107,0.9)]'
          : 'border-white/12 bg-white/[0.04] text-white/75 hover:border-white/25 hover:bg-white/[0.08] hover:text-white',
      )}
    >
      {children}
    </button>
  );
}
