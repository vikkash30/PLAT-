import { ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Brand } from '@/components/Brand';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { id: 'menu', label: 'Menu' },
  { id: 'story', label: 'Our Story' },
  { id: 'orders', label: 'Your Orders' },
];

function LiveDot() {
  return (
    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-primary">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
      </span>
      Live
    </span>
  );
}

/**
 * Minimal premium top bar. Sticky in normal flow so it always owns its own
 * layout space above the hero (no overlap), then frosts into
 * a solid dark bar once the visitor scrolls into the catalogue. Highlights the
 * section in view and hosts the live cart button the add-to-cart animation
 * targets.
 */
export function CustomerNav({
  restaurantName,
  tableLabel,
  isDemo,
  cartCount,
  cartSubtotalLabel,
  onOpenCart,
}: {
  restaurantName: string;
  tableLabel: string;
  isDemo: boolean;
  cartCount: number;
  cartSubtotalLabel: string;
  onOpenCart: () => void;
}) {
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState('menu');

  useEffect(() => {
    const onScroll = () => {
      const hero = document.getElementById('hero');
      const threshold = hero ? hero.offsetHeight - 140 : 420;
      setSolid(window.scrollY > threshold);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (els.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: [0, 0.25, 0.5, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-colors duration-300',
        solid ? 'border-b border-white/10 bg-background/85 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <div className={cn('flex items-center gap-3', !solid && 'text-white')}>
          <Brand name={restaurantName} subtitle={tableLabel} />
          <span className="hidden sm:block">
            <LiveDot />
          </span>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => scrollTo(s.id)}
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-semibold transition',
                active === s.id
                  ? solid
                    ? 'bg-white/10 text-foreground'
                    : 'bg-white/15 text-white'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isDemo && (
            <span className="hidden rounded-full border border-[color:var(--accent)]/40 bg-[color:var(--accent)]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[color:var(--accent)] sm:inline-flex">
              Demo
            </span>
          )}
          <button
            id="nav-cart-btn"
            type="button"
            onClick={onOpenCart}
            className="relative flex h-10 items-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-bold text-primary-foreground shadow-[0_12px_36px_-16px_rgba(32,214,107,0.95)] transition hover:brightness-110"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{cartCount}</span>
            {cartCount > 0 && (
              <span className="hidden font-semibold sm:inline">{cartSubtotalLabel}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
