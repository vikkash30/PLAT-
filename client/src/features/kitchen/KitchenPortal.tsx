import { ChefHat, LogOut, Wifi, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, InlineLoader } from '@/components/ui/empty-state';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { getSocket, joinStaffRoom, SOCKET_EVENTS, useSocketEvent } from '@/lib/socket';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { toast } from '@/store/toast';
import { ItemStatus, type Order } from '@/types';
import { KitchenOrderCard } from './KitchenOrderCard';

type KitchenFilter = 'active' | 'received' | 'accepted' | 'preparing' | 'ready' | 'served' | 'all';

interface OrdersResponse {
  orders: Order[];
  filter: KitchenFilter;
}

interface OrderResponse {
  order: Order;
}

const FILTER_OPTIONS: { value: KitchenFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'received', label: 'New' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'served', label: 'Served' },
  { value: 'all', label: 'All' },
];

/** Client mirror of the server's status filters — used for instant local updates. */
const FILTER_MATCH: Record<KitchenFilter, (order: Order) => boolean> = {
  all: () => true,
  active: (o) => o.status !== ItemStatus.SERVED,
  received: (o) => o.status === ItemStatus.RECEIVED,
  accepted: (o) => o.status === ItemStatus.ACCEPTED,
  preparing: (o) => o.status === ItemStatus.PREPARING,
  ready: (o) => o.status === ItemStatus.READY,
  served: (o) => o.status === ItemStatus.SERVED,
};

function upsert(list: Order[], order: Order): Order[] {
  const idx = list.findIndex((o) => o.id === order.id);
  if (idx === -1) return [order, ...list];
  const copy = list.slice();
  copy[idx] = order;
  return copy;
}

/** Tracks the live Socket.IO connection so the header can show an indicator. */
function useSocketConnected(): boolean {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    setConnected(socket.connected);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  return connected;
}

export function KitchenPortal() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const connected = useSocketConnected();

  const [filter, setFilter] = useState<KitchenFilter>('active');
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItems, setBusyItems] = useState<Set<string>>(new Set());
  const [busyOrders, setBusyOrders] = useState<Set<string>>(new Set());

  const listToken = useRef(0);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  // Force a re-render every 30s so elapsed times and the "late" flag stay fresh.
  const [, setNow] = useState(0);

  const fetchOrders = useCallback(async (target: KitchenFilter, silent = false) => {
    const token = ++listToken.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await api.get<OrdersResponse>(`/kitchen/orders?filter=${target}`, true);
      if (token !== listToken.current) return;
      setOrders(res.orders);
    } catch (err) {
      if (token !== listToken.current) return;
      if (!silent) setError((err as Error).message);
    } finally {
      if (token === listToken.current && !silent) setLoading(false);
    }
  }, []);

  const fetchCounts = useCallback(async () => {
    try {
      const res = await api.get<OrdersResponse>('/kitchen/orders?filter=all', true);
      setAllOrders(res.orders);
    } catch {
      // Counts are best-effort; the visible list already surfaces errors.
    }
  }, []);

  const refresh = useCallback(
    (silent = true) => {
      void fetchOrders(filterRef.current, silent);
      void fetchCounts();
    },
    [fetchOrders, fetchCounts],
  );

  /** Applies a server-returned order locally (moves it in/out of the active filter). */
  const applyOrder = useCallback((order: Order) => {
    setAllOrders((prev) => upsert(prev, order));
    setOrders((prev) => {
      const matches = FILTER_MATCH[filterRef.current](order);
      const idx = prev.findIndex((o) => o.id === order.id);
      if (idx === -1) return matches ? [order, ...prev] : prev;
      if (!matches) return prev.filter((o) => o.id !== order.id);
      const copy = prev.slice();
      copy[idx] = order;
      return copy;
    });
  }, []);

  // Join the staff room and load the first batch once on mount.
  useEffect(() => {
    const token = useAuthStore.getState().token;
    if (token) joinStaffRoom(token);
  }, []);

  useEffect(() => {
    void fetchCounts();
    const id = setInterval(() => setNow((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, [fetchCounts]);

  // Refetch whenever the selected filter changes (initial load included).
  useEffect(() => {
    void fetchOrders(filter, false);
  }, [filter, fetchOrders]);

  // Realtime: new / updated orders and session changes always resync the board.
  useSocketEvent<Order>(SOCKET_EVENTS.ORDER_NEW, (order) => {
    const table = order?.table?.number;
    toast.info('New order', table ? `Table ${table}` : undefined);
    refresh(true);
  });
  useSocketEvent(SOCKET_EVENTS.ORDER_ITEM_UPDATED, () => refresh(true));
  useSocketEvent<Order>(SOCKET_EVENTS.ORDER_UPDATED, () => refresh(true));
  useSocketEvent(SOCKET_EVENTS.SESSION_UPDATED, () => refresh(true));

  const advanceItem = useCallback(
    async (itemId: string, next: ItemStatus) => {
      setBusyItems((prev) => new Set(prev).add(itemId));
      try {
        const res = await api.patch<OrderResponse>(
          `/kitchen/items/${itemId}/status`,
          { status: next },
          true,
        );
        applyOrder(res.order);
      } catch (err) {
        toast.error('Update failed', (err as Error).message);
        refresh(true);
      } finally {
        setBusyItems((prev) => {
          const remaining = new Set(prev);
          remaining.delete(itemId);
          return remaining;
        });
      }
    },
    [applyOrder, refresh],
  );

  const acceptOrder = useCallback(
    async (orderId: string) => {
      setBusyOrders((prev) => new Set(prev).add(orderId));
      try {
        const res = await api.post<OrderResponse>(`/kitchen/orders/${orderId}/accept`, undefined, true);
        applyOrder(res.order);
      } catch (err) {
        toast.error('Could not accept order', (err as Error).message);
        refresh(true);
      } finally {
        setBusyOrders((prev) => {
          const remaining = new Set(prev);
          remaining.delete(orderId);
          return remaining;
        });
      }
    },
    [applyOrder, refresh],
  );

  const counts = useMemo<Record<KitchenFilter, number>>(() => {
    const base: Record<KitchenFilter, number> = {
      active: 0,
      received: 0,
      accepted: 0,
      preparing: 0,
      ready: 0,
      served: 0,
      all: allOrders.length,
    };
    for (const o of allOrders) {
      if (o.status === ItemStatus.RECEIVED) base.received += 1;
      else if (o.status === ItemStatus.ACCEPTED) base.accepted += 1;
      else if (o.status === ItemStatus.PREPARING) base.preparing += 1;
      else if (o.status === ItemStatus.READY) base.ready += 1;
      else if (o.status === ItemStatus.SERVED) base.served += 1;
      if (o.status !== ItemStatus.SERVED) base.active += 1;
    }
    return base;
  }, [allOrders]);

  const options = useMemo<SegmentedOption<KitchenFilter>[]>(
    () => FILTER_OPTIONS.map((o) => ({ ...o, count: counts[o.value] })),
    [counts],
  );

  const filterLabel = FILTER_OPTIONS.find((o) => o.value === filter)?.label ?? 'Active';

  const signOut = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Brand name="Saffron & Sage" subtitle="Kitchen Display" />

          <div className="flex items-center gap-3">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                connected ? 'bg-success/15 text-success' : 'bg-destructive/12 text-destructive',
              )}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {connected ? 'Live' : 'Offline'}
            </span>

            {user && (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-tight">{user.name}</p>
                <p className="text-xs text-muted-foreground">{user.role}</p>
              </div>
            )}

            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl<KitchenFilter> options={options} value={filter} onChange={setFilter} />
          <p className="text-sm font-medium text-muted-foreground">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'}
          </p>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => refresh(false)} />
        ) : loading ? (
          <InlineLoader label="Loading kitchen orders…" />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<ChefHat className="h-6 w-6" />}
            title="No orders in the kitchen right now"
            description={`Nothing in "${filterLabel}". New tickets appear here automatically as guests order.`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {orders.map((order) => (
              <KitchenOrderCard
                key={order.id}
                order={order}
                busyOrder={busyOrders.has(order.id)}
                busyItemIds={busyItems}
                onAcceptOrder={acceptOrder}
                onAdvanceItem={advanceItem}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
