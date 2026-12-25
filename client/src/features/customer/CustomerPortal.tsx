import {
  CheckCircle2,
  Home,
  ReceiptText,
  RefreshCw,
  ScanLine,
  ShoppingCart,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { FullPageLoader, Skeleton } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { joinTableRoom, SOCKET_EVENTS, useSocketEvent } from '@/lib/socket';
import { cn, formatMoney } from '@/lib/utils';
import { useCartStore } from '@/store/cart';
import { toast } from '@/store/toast';
import {
  SessionStatus,
  type MenuCategory,
  type MenuItem,
  type PublicConfig,
  type SessionDetail,
} from '@/types';
import { CartSheet } from './CartSheet';
import { MenuItemCard } from './MenuItemCard';
import { OrderTracker } from './OrderTracker';

type MenuCategoryWithItems = MenuCategory & { items: MenuItem[] };

function LiveDot() {
  return (
    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-success">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      Live
    </span>
  );
}

function CategoryTab({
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
        'shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold transition',
        active
          ? 'bg-primary text-primary-foreground shadow-soft'
          : 'bg-muted text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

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

/**
 * Customer ordering portal, entered by scanning a table QR code at /t/:qrToken.
 * Opens (or resumes) the table session, browses the live menu, builds a cart and
 * places orders — then tracks every dish in real time until the bill is settled.
 */
export function CustomerPortal() {
  const { qrToken } = useParams<{ qrToken: string }>();

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [restaurantName, setRestaurantName] = useState('');
  const [categories, setCategories] = useState<MenuCategoryWithItems[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [startingSession, setStartingSession] = useState(false);

  const lines = useCartStore((s) => s.lines);
  const count = useCartStore((s) => s.itemCount());
  const subtotal = useCartStore((s) => s.subtotal());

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

  const qtyByItem = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of lines) map[l.menuItemId] = (map[l.menuItemId] ?? 0) + l.quantity;
    return map;
  }, [lines]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.items.length > 0),
    [categories],
  );

  const shownCategories = useMemo(() => {
    if (activeCategory === 'all') return visibleCategories;
    const match = visibleCategories.filter((c) => c.id === activeCategory);
    return match.length > 0 ? match : visibleCategories;
  }, [activeCategory, visibleCategories]);

  const handleAdd = useCallback(
    (item: MenuItem) => {
      if (orderingLocked) return;
      useCartStore.getState().add({
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
      });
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
      document.getElementById('your-orders')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      toast.error('Could not place order', e instanceof Error ? e.message : undefined);
    } finally {
      setPlacing(false);
    }
  }, [placing, refetch]);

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
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-extrabold leading-tight">{name}</p>
            <div className="mt-0.5 flex items-center gap-2">
              <p className="truncate text-xs text-muted-foreground">{tableLabel}</p>
              <LiveDot />
            </div>
          </div>
          <Button size="sm" className="gap-2" onClick={() => setCartOpen(true)}>
            <ShoppingCart className="h-4 w-4" />
            <span className="font-bold">{count}</span>
            {count > 0 && (
              <span className="hidden font-semibold sm:inline">{formatMoney(subtotal, currency)}</span>
            )}
          </Button>
        </div>
      </header>

      {!orderingLocked && visibleCategories.length > 0 && (
        <div className="sticky top-16 z-30 border-b border-border bg-background/90 backdrop-blur">
          <div className="no-scrollbar mx-auto flex max-w-3xl gap-2 overflow-x-auto px-4 py-2.5">
            <CategoryTab active={activeCategory === 'all'} onClick={() => setActiveCategory('all')}>
              All
            </CategoryTab>
            {visibleCategories.map((c) => (
              <CategoryTab
                key={c.id}
                active={activeCategory === c.id}
                onClick={() => setActiveCategory(c.id)}
              >
                {c.name}
              </CategoryTab>
            ))}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 py-5">
        {orderingLocked ? (
          <div className="rounded-2xl border border-success/30 bg-success/10 p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <h2 className="mt-3 font-display text-lg font-extrabold">Bill settled — thank you!</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              This table session is closed, so ordering is paused. Scan the QR code again to start a
              fresh session.
            </p>
            <Button className="mt-4 gap-2" loading={startingSession} onClick={handleNewSession}>
              <RefreshCw className="h-4 w-4" /> Start a new session
            </Button>
          </div>
        ) : (
          <section className="space-y-5">
            {menuLoading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex gap-3 rounded-2xl border border-border bg-card p-3 shadow-card sm:flex-col"
                  >
                    <Skeleton className="h-24 w-28 shrink-0 rounded-xl sm:aspect-[4/3] sm:h-auto sm:w-full" />
                    <div className="flex-1 space-y-2 py-1">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : menuError ? (
              <ErrorState
                message={menuError}
                onRetry={() => {
                  setMenuLoading(true);
                  void loadMenu().finally(() => setMenuLoading(false));
                }}
              />
            ) : visibleCategories.length === 0 ? (
              <EmptyState
                title="Menu coming soon"
                description="There are no dishes available right now. Please check back shortly."
              />
            ) : (
              <div className="space-y-7">
                {shownCategories.map((category) => (
                  <div key={category.id} className="space-y-3">
                    <h3 className="font-display text-base font-extrabold tracking-tight">
                      {category.name}
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {category.items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          currency={currency}
                          quantity={qtyByItem[item.id] ?? 0}
                          disabled={orderingLocked}
                          onAdd={handleAdd}
                          onDecrement={handleDecrement}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section id="your-orders" className="mt-8 scroll-mt-32 space-y-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-extrabold tracking-tight">Your orders</h2>
            {detail.orders.length > 0 && <Badge variant="secondary">{detail.orders.length}</Badge>}
          </div>
          <OrderTracker orders={detail.orders} currency={currency} />
        </section>

        <section className="mt-8 space-y-4">
          <h2 className="font-display text-lg font-extrabold tracking-tight">Bill summary</h2>
          <BillSummary detail={detail} currency={currency} />
        </section>
      </main>

      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        currency={currency}
        taxPercent={taxPercent}
        locked={orderingLocked}
        placing={placing}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );
}
