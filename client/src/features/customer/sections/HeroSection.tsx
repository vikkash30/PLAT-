import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Box, Flame, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { cn, formatMoney } from '@/lib/utils';
import type { MenuItem } from '@/types';
import { FoodModel } from '../food/FoodModel';
import { FoodImage } from '../food/FoodImage';
import { dishForItem, imageFor, type FeaturedDish } from '../food/foodModels';

const EMERALD = '#20D66B';
const AMBER = '#E99A35';

/**
 * Cinematic hero. A large, realistic photograph of the selected signature dish
 * floats on an emerald spotlight with a soft parallax tilt; choosing another
 * dish swaps the imagery, copy and price. No background grid, no stand-in
 * geometry — real food photography framed like a premium product shot.
 */
export function HeroSection({
  restaurantName,
  featured,
  currency,
  paused = false,
  onExplore,
  onOpenDetail,
}: {
  restaurantName: string;
  featured: FeaturedDish[];
  currency: string;
  paused?: boolean;
  onExplore: () => void;
  onOpenDetail: (item: MenuItem) => void;
}) {
  const [index, setIndex] = useState(0);

  const active = featured[Math.min(index, Math.max(featured.length - 1, 0))];
  const item = active?.item;
  const style = active ? dishForItem(active.item, active.categoryName) : null;

  return (
    <section id="hero" className="relative isolate overflow-hidden">
      {/* Ambient stage lighting: emerald spotlight + warm amber rim. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(48% 55% at 76% 30%, rgba(32,214,107,0.22), transparent 68%),' +
              'radial-gradient(42% 48% at 10% 88%, rgba(233,154,53,0.16), transparent 70%)',
          }}
        />
        <div className="sr-veil absolute inset-0" />
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-10 sm:pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-20 lg:pt-14">
        {/* Copy */}
        <div className="order-2 space-y-7 lg:order-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Signature dishes
          </span>

          <div className="space-y-4">
            <h1 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-5xl lg:text-[3.6rem]">
              {restaurantName}
            </h1>
            <p className="max-w-md text-base leading-relaxed text-white/65 sm:text-lg">
              A modern kitchen where every plate tells a story — crafted on fire, served with
              intent.
            </p>
          </div>

          <AnimatePresence mode="wait">
            {item && style && (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.38, ease: 'easeOut' }}
                className="space-y-3 border-l-2 pl-4"
                style={{ borderColor: EMERALD }}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
                    {active?.categoryName}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {item.name}
                  </h2>
                  <span className="font-display text-xl font-extrabold" style={{ color: AMBER }}>
                    {formatMoney(item.price, currency)}
                  </span>
                </div>
                <p className="max-w-md text-sm leading-relaxed text-white/60">
                  {item.description ?? style.story}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExplore}
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-[0_18px_50px_-18px_rgba(32,214,107,0.85)] transition hover:brightness-110 active:scale-[0.98]"
            >
              Explore Menu
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </button>
            {item && (
              <button
                type="button"
                onClick={() => onOpenDetail(item)}
                className="glass-panel inline-flex h-12 items-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10"
              >
                <Box className="h-4 w-4" /> Inspect in 3D
              </button>
            )}
          </div>
        </div>

        {/* Stage */}
        <div className="relative order-1 lg:order-2">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md sm:aspect-square">
            {/* Cinematic green spotlight behind the dish. */}
            <div
              aria-hidden
              className="absolute inset-x-6 bottom-6 top-2 rounded-full blur-3xl"
              style={{ background: 'radial-gradient(circle at 50% 55%, rgba(32,214,107,0.45), transparent 70%)' }}
            />
            <div
              aria-hidden
              className="absolute inset-x-10 bottom-2 h-16 rounded-[50%] bg-black/60 blur-2xl"
            />

            <div className="relative h-full w-full overflow-hidden rounded-[2rem] border border-white/10 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
              <AnimatePresence mode="wait">
                {item && (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    className="h-full w-full"
                  >
                    <FoodModel
                      name={item.name}
                      imageUrl={imageFor(item, 'square')}
                      accent={EMERALD}
                      modelUrl={style?.modelUrl}
                      className="h-full w-full"
                      tilt
                      float={!paused}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Bottom scrim + price chip. */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              {item && (
                <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-semibold text-white/85 backdrop-blur">
                    <Flame className="h-3.5 w-3.5" style={{ color: AMBER }} /> Chef&rsquo;s pick
                  </span>
                  <span className="rounded-full bg-primary px-3 py-1.5 font-display text-sm font-extrabold text-primary-foreground">
                    {formatMoney(item.price, currency)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Signature dish selector. */}
      {featured.length > 1 && (
        <div className="relative mx-auto max-w-6xl px-5 pb-12 lg:pb-16">
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {featured.map((dish, i) => {
              const selected = i === index;
              const a = dishForItem(dish.item, dish.categoryName);
              return (
                <button
                  key={dish.item.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={cn(
                    'group flex shrink-0 items-center gap-3 rounded-2xl border p-2 pr-5 text-left backdrop-blur transition',
                    selected
                      ? 'border-primary/50 bg-primary/10 shadow-[0_12px_40px_-20px_rgba(32,214,107,0.9)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]',
                  )}
                >
                  <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/5">
                    <FoodImage
                      item={dish.item}
                      className="h-full w-full"
                      imgClassName="transition duration-500 group-hover:scale-110"
                    />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        'block truncate text-sm font-semibold',
                        selected ? 'text-white' : 'text-white/80',
                      )}
                    >
                      {dish.item.name}
                    </span>
                    <span
                      className="block text-xs font-semibold"
                      style={{ color: selected ? a.accent : 'rgba(255,255,255,0.5)' }}
                    >
                      {formatMoney(dish.item.price, currency)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
