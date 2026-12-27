import { CheckCircle2, Home, RefreshCw, ScanLine } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/empty-state';
import { FullPageLoader, Skeleton } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { joinTableRoom, SOCKET_EVENTS, useSocketEvent } from '@/lib/socket';
import { cn, formatMoney } from '@/lib/utils';
import { useCartStore } from '@/store/cart';
import { toast } from '@/store/toast';
import {
  SessionStatus,
  type MenuItem,
  type PublicConfig,
  type SessionDetail,
} from '@/types';
import { AddToCartOverlay } from './AddToCartOverlay';
import { CartSheet } from './CartSheet';
import { CustomerNav } from './CustomerNav';
import { FoodDetailModal } from './food/FoodDetailModal';
import { flyToCart } from './food/addFx';
import { dishForItem, imageFor, pickFeatured } from './food/foodModels';
import { FoodCatalog, type MenuCategoryWithItems } from './sections/FoodCatalog';
import { HeroSection } from './sections/HeroSection';
import { OrderTracking } from './sections/OrderTracking';
import { StoryGallery, type GalleryImage } from './sections/StoryGallery';

function BillRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn('text-muted-foreground', strong && 'font-semibold text-foreground')}>{label}</span>
      <span className={cn('font-semibold', strong && 'font-display text-base font-extrabold')}>{value}</span>
    </div>
  );
}

function BillSummary({ detail, currency }: { detail: SessionDetail; currency: string }) {
  const { totals, session, payments, orders } = detail;
  const settled = session.status === SessionStatus.PAID || session.status === SessionStatus.CLOSED;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Table bill
        </span>
        <Badge variant={settled ? 'success' : 'default'}>{settled ? 'Settled' : 'Open'}</Badge>
      </div>

      <div className="space-y-1.5 text-sm">
        <BillRow label="Subtotal" value={formatMoney(totals.subtotal, currency)} />
        <BillRow label={`Taxes (${totals.taxPercent}%)`} value={formatMoney(totals.taxAmount, currency)} />
        <div className="my-1 border-t border-border" />
        <BillRow label="Total" value={formatMoney(totals.total, currency)} strong />

        {payments.length > 0 && (
          <>
            <div className="my-1 border-t border-border" />
            <BillRow label="Amount paid" value={formatMoney(totals.paid, currency)} />
            <BillRow label="Balance due" value={formatMoney(totals.balance, currency)} strong />
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {totals.itemCount} item{totals.itemCount === 1 ? '' : 's'} across {orders.length} order
        {orders.length === 1 ? '' : 's'}. Please settle the bill at the counter.
      </p>
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Customer ordering portal, entered by scanning a table QR code at /t/:qrToken.
 * Opens (or resumes) the table session, browses the live menu through an
 * interactive 3D experience, builds a cart and places orders — then tracks every
 * dish in real time until the bill is settled.
 *
 * This is the Customer portal only: it reuses the existing public APIs, cart
 * store and Socket.IO events and never touches the kitchen, cashier or backend.
 */
export function CustomerPortal() {
  const { qrToken } = useParams<{ qrToken: string }>();
  const [searchParams] = useSearchParams();
  const isDemo = searchParams.get('demo') === '1';

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [restaurantName, setRestaurantName] = useState('');
  const [categories, setCategories] = useState<MenuCategoryWithItems[]>([]);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [detailCategory, setDetailCategory] = useState('');

  const count = useCartStore((s) => s.itemCount());
  const subtotal = useCartStore((s) => s.subtotal());
  const lines = useCartStore((s) => s.lines);

  const detailRef = useRef<SessionDetail | null>(null);
  // One idempotency key per submission attempt; reused so a retry can't duplicate.
  const clientTokenRef = useRef('');

  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  const loadMenu = useCallback(async () => {
    try {
      const res = await api.get<{ categories: MenuCategoryWithItems[] }>('/public/menu');
      setCategories(res.categories);
      setMenuError(null);
    } catch (e) {
      setMenuError(e instanceof Error ? e.message : 'Could not load the menu');
    }
  }, []);

  const refetch = useCallback(async () => {
    void loadMenu();
    const current = detailRef.current;
    if (!current) return;
    try {
      setDetail(await api.get<SessionDetail>(`/public/sessions/${current.session.id}`));
    } catch {
      // Transient failure — keep the last known state.
    }
  }, [loadMenu]);

  // Boot: read public config, load the menu and open/resume the table session.
  useEffect(() => {
    let cancelled = false;
    setBooting(true);
    setBootError(null);

    void api
      .get<PublicConfig>('/public/config')
      .then((c) => {
        if (!cancelled) setConfig(c);
      })
      .catch(() => undefined);

    void api
      .get<{ categories: MenuCategoryWithItems[] }>('/public/menu')
      .then((res) => {
        if (!cancelled) {
          setCategories(res.categories);
          setMenuError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setMenuError(e instanceof Error ? e.message : 'Could not load the menu');
      })
      .finally(() => {
        if (!cancelled) setMenuLoading(false);
      });

    if (!qrToken) {
      setBootError('This link is missing a table code. Please scan the QR code on your table again.');
      setBooting(false);
      return () => {
        cancelled = true;
      };
    }

    void api
      .post<SessionDetail>('/public/sessions/open', { qrToken })
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setRestaurantName(d.restaurantName ?? '');
        useCartStore.getState().bindSession(d.session.id);
        joinTableRoom(d.table.id, d.session.id);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) {
          setBootError(e.message);
        } else {
          setBootError(e instanceof Error ? e.message : 'We could not open this table session.');
        }
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [qrToken]);

  // Realtime: any change refreshes the session + menu without a page reload.
  useSocketEvent(SOCKET_EVENTS.ORDER_NEW, () => void refetch());
  useSocketEvent(SOCKET_EVENTS.ORDER_UPDATED, () => void refetch());
  useSocketEvent(SOCKET_EVENTS.ORDER_ITEM_UPDATED, () => void refetch());
  useSocketEvent(SOCKET_EVENTS.SESSION_UPDATED, () => void refetch());
  useSocketEvent(SOCKET_EVENTS.MENU_UPDATED, () => void refetch());

  const currency = config?.currency ?? 'INR';
  const taxPercent = config?.taxPercent ?? detail?.totals.taxPercent ?? 0;
  const name = restaurantName || config?.restaurantName || 'Restaurant';

  const orderingLocked = detail ? detail.session.status !== SessionStatus.OPEN : false;
  const tableLabel = detail ? detail.table.label ?? `Table ${detail.table.number}` : '';

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.items.length > 0),
    [categories],
  );

  const featured = useMemo(() => pickFeatured(categories, 5), [categories]);

  const galleryImages = useMemo<GalleryImage[]>(() => {
    const seen = new Set<string>();
    const out: GalleryImage[] = [];
    for (const c of categories) {
      for (const it of c.items) {
        const url = imageFor(it, 'portrait_4_3');
        if (!seen.has(url)) {
          seen.add(url);
          out.push({ url, label: it.name });
        }
        if (out.length >= 7) return out;
      }
    }
    return out;
  }, [categories]);

  const qtyByItem = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of lines) map[l.menuItemId] = (map[l.menuItemId] ?? 0) + l.quantity;
    return map;
  }, [lines]);

  const categoryNameFor = useCallback(
    (item: MenuItem) => {
      for (const c of categories) if (c.items.some((i) => i.id === item.id)) return c.name;
      return '';
    },
    [categories],
  );

  const openDetail = useCallback(
    (item: MenuItem, categoryName?: string) => {
      setDetailItem(item);
      setDetailCategory(categoryName ?? categoryNameFor(item));
    },
    [categoryNameFor],
  );

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleAdd = useCallback(
    (item: MenuItem, el: HTMLElement | null) => {
      if (orderingLocked) return;
      useCartStore.getState().add({
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
      });
      flyToCart(el, { imageUrl: imageFor(item, 'square'), accent: dishForItem(item).accent });
      toast.success('Added to cart', item.name);
    },
    [orderingLocked],
  );

  // Add straight from the 3D inspection modal, carrying quantity + instructions.
  const handleAddFromDetail = useCallback(
    (
      item: MenuItem,
      quantity: number,
      instructions: string,
      sourceEl: HTMLElement | null,
    ) => {
      if (orderingLocked) return;
      const store = useCartStore.getState();
      const base = {
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
      };
      const trimmed = instructions.trim();
      if (trimmed) {
        const key = `${item.id}::${trimmed}`;
        const existing = store.lines.find((l) => l.key === key);
        if (existing) store.setQuantity(key, existing.quantity + quantity);
        else {
          store.add(base, quantity);
          store.setInstructions(`${item.id}::`, trimmed);
        }
      } else {
        store.add(base, quantity);
      }
      flyToCart(sourceEl, { imageUrl: imageFor(item, 'square'), accent: dishForItem(item).accent });
      toast.success('Added to cart', item.name);
    },
    [orderingLocked],
  );

  const handleDecrement = useCallback((item: MenuItem) => {
    const all = useCartStore.getState().lines;
    const line =
      all.find((l) => l.menuItemId === item.id && l.instructions === '') ??
      all.find((l) => l.menuItemId === item.id);
    if (line) useCartStore.getState().setQuantity(line.key, line.quantity - 1);
  }, []);

  const handlePlaceOrder = useCallback(async () => {
    const current = detailRef.current;
    if (!current || placing) return;
    const cartLines = useCartStore.getState().lines;
    if (cartLines.length === 0) return;

    if (!clientTokenRef.current) clientTokenRef.current = crypto.randomUUID();

    setPlacing(true);
    try {
      await api.post('/public/orders', {
        sessionId: current.session.id,
        clientToken: clientTokenRef.current,
        items: cartLines.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          instructions: l.instructions.trim() || null,
        })),
      });
      clientTokenRef.current = '';
      useCartStore.getState().clear();
      setCartOpen(false);
      toast.success('Order placed', 'We sent it to the kitchen — track it below.');
      await refetch();
      window.setTimeout(() => scrollTo('orders'), 60);
    } catch (e) {
      toast.error('Could not place order', e instanceof Error ? e.message : undefined);
    } finally {
      setPlacing(false);
    }
  }, [placing, refetch, scrollTo]);

  const handleNewSession = useCallback(async () => {
    if (!qrToken) return;
    setStartingSession(true);
    try {
      const d = await api.post<SessionDetail>('/public/sessions/open', { qrToken });
      setDetail(d);
      setRestaurantName(d.restaurantName ?? '');
      useCartStore.getState().bindSession(d.session.id);
      joinTableRoom(d.table.id, d.session.id);
      toast.success('New session started', 'You can order again now.');
    } catch (e) {
      toast.error('Could not start a new session', e instanceof Error ? e.message : undefined);
    } finally {
      setStartingSession(false);
    }
  }, [qrToken]);

  if (booting) return <FullPageLoader label="Opening your table…" />;

  if (bootError || !detail) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ScanLine className="h-7 w-7" />
        </span>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold">We couldn&rsquo;t open this table</h1>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            {bootError ?? 'This table session is currently unavailable.'}
          </p>
        </div>
        <Link to="/" className={cn(buttonVariants({ variant: 'outline' }), 'gap-2')}>
          <Home className="h-4 w-4" /> Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <CustomerNav
        restaurantName={name}
        tableLabel={tableLabel}
        isDemo={isDemo}
        cartCount={count}
        cartSubtotalLabel={count > 0 ? formatMoney(subtotal, currency) : ''}
        onOpenCart={() => setCartOpen(true)}
      />

      <HeroSection
        restaurantName={name}
        featured={featured}
        currency={currency}
        onExplore={() => scrollTo(orderingLocked ? 'orders' : 'menu')}
        onOpenDetail={(item) => openDetail(item)}
      />

      {orderingLocked ? (
        <section className="mx-auto max-w-2xl px-5 py-16">
          <div className="rounded-3xl border border-success/30 bg-success/10 p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <h2 className="mt-3 font-display text-xl font-extrabold">Bill settled — thank you!</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              This table session is closed, so ordering is paused. Scan the QR code again to start a
              fresh session.
            </p>
            <Button className="mt-4 gap-2" loading={startingSession} onClick={handleNewSession}>
              <RefreshCw className="h-4 w-4" /> Start a new session
            </Button>
          </div>
        </section>
      ) : menuLoading ? (
        <section id="menu" className="scroll-mt-20 bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-5">
            <Skeleton className="h-9 w-56" />
            <div className="mt-8">
              <MenuSkeleton />
            </div>
          </div>
        </section>
      ) : menuError ? (
        <section id="menu" className="scroll-mt-20 bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-2xl px-5">
            <ErrorState
              message={menuError}
              onRetry={() => {
                setMenuLoading(true);
                void loadMenu().finally(() => setMenuLoading(false));
              }}
            />
          </div>
        </section>
      ) : (
        <FoodCatalog
          categories={visibleCategories}
          currency={currency}
          orderingLocked={orderingLocked}
          qtyByItem={qtyByItem}
          onOpen={openDetail}
          onAdd={handleAdd}
          onDecrement={handleDecrement}
        />
      )}

      <StoryGallery restaurantName={name} images={galleryImages} />

      <OrderTracking orders={detail.orders} currency={currency} />

      <section className="border-t border-border/70 bg-secondary/40 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl space-y-4 px-5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Bill summary
          </h2>
          <BillSummary detail={detail} currency={currency} />
        </div>
      </section>

      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        currency={currency}
        taxPercent={taxPercent}
        locked={orderingLocked}
        placing={placing}
        onPlaceOrder={handlePlaceOrder}
      />

      <FoodDetailModal
        item={detailItem}
        categoryName={detailCategory}
        currency={currency}
        open={Boolean(detailItem)}
        disabled={orderingLocked}
        onClose={() => setDetailItem(null)}
        onAdd={handleAddFromDetail}
      />

      <AddToCartOverlay />
    </div>
  );
}
