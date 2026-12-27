import { AnimatePresence, motion } from 'framer-motion';
import { Box, Boxes, Check, Layers, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { cn, formatMoney } from '@/lib/utils';
import type { MenuItem } from '@/types';
import { FoodModel } from '../food/FoodModel';
import { dishForItem, imageFor } from '../food/foodModels';
import { usePrefers3d } from '../food/prefers3d';
import { use3dSupport } from '../food/use3dSupport';

const MAX_QTY = 10;
const EMERALD = '#20D66B';
const AMBER = '#E99A35';

/**
 * Interactive inspection view for a single dish. Rotate the dish, zoom in on the
 * detail, peel layered desserts apart to read what each layer is — then pick a
 * quantity, add instructions and drop the real item into the cart. All copy,
 * pricing and customisation come from the existing backend data.
 */
export function FoodDetailModal({
  item,
  categoryName,
  currency,
  open,
  disabled = false,
  onClose,
  onAdd,
}: {
  item: MenuItem | null;
  categoryName?: string;
  currency: string;
  open: boolean;
  disabled?: boolean;
  onClose: () => void;
  onAdd: (item: MenuItem, quantity: number, instructions: string, sourceEl: HTMLElement | null) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [exploded, setExploded] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [justAdded, setJustAdded] = useState(false);

  const { webgl } = use3dSupport();
  const pref3d = usePrefers3d((s) => s.enabled);
  const toggle3d = usePrefers3d((s) => s.toggle);

  const style = useMemo(
    () => (item ? dishForItem(item, categoryName) : null),
    [item, categoryName],
  );
  const layers = style?.layers ?? [];

  // Reset the inspection state whenever a different dish is opened.
  useEffect(() => {
    setQuantity(1);
    setInstructions('');
    setExploded(false);
    setActiveIndex(null);
    setResetKey(0);
    setJustAdded(false);
  }, [item?.id]);

  if (!item || !style) return null;

  const total = item.price * quantity;

  const handleAdd = (e: MouseEvent<HTMLButtonElement>) => {
    onAdd(item, quantity, instructions, e.currentTarget);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1300);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item.name}
      description={categoryName ? `${categoryName} · ${formatMoney(item.price, currency)}` : undefined}
      size="lg"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Stage */}
        <div className="space-y-3">
          <div
            className="relative overflow-hidden rounded-2xl border border-white/10"
            style={{ background: 'radial-gradient(70% 70% at 50% 32%, rgba(32,214,107,0.22), #0A0E0B 72%)' }}
          >
            <FoodModel
              name={item.name}
              imageUrl={imageFor(item, 'square')}
              accent={EMERALD}
              modelUrl={style.modelUrl}
              interactive
              zoom
              resetKey={resetKey}
              className="aspect-[4/3] w-full lg:aspect-square"
            />
            <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/45 px-3 py-1 text-[11px] font-medium text-white/75 backdrop-blur">
              Drag to rotate · scroll or use the controls to zoom
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setResetKey((k) => k + 1)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset view
            </Button>
            {layers.length > 0 && (
              <Button
                variant={exploded ? 'default' : 'outline'}
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setExploded((v) => !v);
                  if (exploded) setActiveIndex(null);
                }}
              >
                <Layers className="h-3.5 w-3.5" />
                {exploded ? 'Reassemble' : 'Separate layers'}
              </Button>
            )}
            {webgl && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto gap-1.5 text-muted-foreground"
                onClick={toggle3d}
              >
                {pref3d ? <Box className="h-3.5 w-3.5" /> : <Boxes className="h-3.5 w-3.5" />}
                {pref3d ? '3D on' : '3D off'}
              </Button>
            )}
          </div>

          {/* Layer separation */}
          <AnimatePresence initial={false}>
            {layers.length > 0 && exploded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="space-y-2 pt-1">
                  {layers.map((layer, i) => {
                    const active = activeIndex === i;
                    return (
                      <motion.button
                        key={layer.id}
                        type="button"
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.06 }}
                        onClick={() => setActiveIndex(active ? null : i)}
                        className={cn(
                          'group flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition',
                          active
                            ? 'border-primary/45 bg-primary/10'
                            : 'border-border bg-card/60 hover:bg-muted/50',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                            active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{layer.name}</span>
                            {active && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-primary">
                                <Sparkles className="h-3 w-3" /> selected
                              </span>
                            )}
                          </span>
                          <span
                            className={cn(
                              'mt-0.5 block text-xs text-muted-foreground',
                              !active && 'line-clamp-1',
                            )}
                          >
                            {layer.description}
                          </span>
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Details */}
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <Badge className="gap-1 border border-primary/25 bg-primary/10 text-primary">
              <Sparkles className="h-3.5 w-3.5" /> {layers.length > 0 ? 'Layered signature' : 'Chef’s signature'}
            </Badge>
            {!item.isAvailable && <Badge variant="destructive">Unavailable</Badge>}
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {item.description ?? style.story}
          </p>
          <p
            className="rounded-xl border border-border bg-card/60 p-3.5 text-sm leading-relaxed text-muted-foreground"
            style={{ boxShadow: `inset 3px 0 0 0 ${AMBER}` }}
          >
            {style.story}
          </p>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Special instructions
            </span>
            <Textarea
              rows={2}
              disabled={disabled}
              placeholder="e.g. less spicy, no onions, extra gravy"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-2.5">
            <span className="pl-1 text-sm font-semibold">Quantity</span>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-7 text-center text-sm font-bold">{quantity}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={disabled || quantity >= MAX_QTY}
                onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Button
            className="w-full gap-2"
            size="lg"
            variant={justAdded ? 'success' : 'default'}
            disabled={disabled || !item.isAvailable}
            onClick={handleAdd}
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" /> Added to cart
              </>
            ) : (
              <>Add {quantity} · {formatMoney(total, currency)}</>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
