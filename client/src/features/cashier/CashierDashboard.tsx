import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Armchair,
  CircleCheckBig,
  ClipboardList,
  Clock,
  DoorOpen,
  IndianRupee,
  LayoutGrid,
  Users,
  Wallet,
} from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/socket';
import { formatMoney, formatTime } from '@/lib/utils';
import { SessionStatus, type ActiveTableSummary, type DashboardStats } from '@/types';

export function CashierDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [tables, setTables] = useState<ActiveTableSummary[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [tablesError, setTablesError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setStatsError(null);
    try {
      const data = await api.get<DashboardStats>('/cashier/dashboard', true);
      setStats(data);
    } catch (err) {
      setStatsError((err as Error).message);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadTables = useCallback(async () => {
    setTablesError(null);
    try {
      const data = await api.get<{ tables: ActiveTableSummary[] }>('/cashier/sessions/active', true);
      setTables(data.tables);
    } catch (err) {
      setTablesError((err as Error).message);
    } finally {
      setTablesLoading(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    void loadStats();
    void loadTables();
  }, [loadStats, loadTables]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useSocketEvent('order:new', refreshAll);
  useSocketEvent('order:updated', refreshAll);
  useSocketEvent('order:itemUpdated', refreshAll);
  useSocketEvent('session:updated', refreshAll);
  useSocketEvent('payment:new', refreshAll);
  useSocketEvent('tables:updated', refreshAll);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Live snapshot of the floor, billing and today&apos;s sales.
        </p>
      </header>

      {/* Stats */}
      {statsError ? (
        <ErrorState message={statsError} onRetry={loadStats} />
      ) : statsLoading && !stats ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total tables" value={stats.totalTables} icon={LayoutGrid} tone="default" />
          <StatCard label="Occupied" value={stats.occupiedTables} icon={Armchair} tone="warning" />
          <StatCard label="Free" value={stats.freeTables} icon={DoorOpen} tone="success" />
          <StatCard label="Ongoing orders" value={stats.ongoingOrders} icon={ClipboardList} tone="info" />
          <StatCard label="Completed today" value={stats.completedOrdersToday} icon={CircleCheckBig} tone="success" />
          <StatCard label="Pending payments" value={stats.pendingPayments} icon={Wallet} tone="warning" />
          <StatCard
            label="Today's sales"
            value={formatMoney(stats.todaySales)}
            icon={IndianRupee}
            tone="primary"
          />
        </div>
      ) : null}

      {/* Active tables */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold tracking-tight">Active tables</h2>
            <p className="text-sm text-muted-foreground">Tables with an open session right now.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/cashier/orders')}>
            Open orders
          </Button>
        </div>

        {tablesError ? (
          <ErrorState message={tablesError} onRetry={loadTables} />
        ) : tablesLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : tables.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No active tables"
            description="When guests scan a table QR code, their session will appear here."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {tables.map((summary) => {
              const paid =
                summary.session.status === SessionStatus.PAID || summary.totals.balance <= 0;
              return (
                <Card
                  key={summary.session.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate('/cashier/orders')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') navigate('/cashier/orders');
                  }}
                  className="cursor-pointer transition hover:border-primary/40 hover:shadow-card"
                >
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-xl font-extrabold">Table {summary.table.number}</p>
                        {summary.table.label && (
                          <p className="text-xs text-muted-foreground">{summary.table.label}</p>
                        )}
                      </div>
                      <Badge variant={paid ? 'success' : 'warning'}>{paid ? 'Paid' : 'Unpaid'}</Badge>
                    </div>

                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <ClipboardList className="h-4 w-4" />
                        {summary.orders.length} order{summary.orders.length === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4" />
                        {formatTime(summary.session.openedAt)}
                      </span>
                    </div>

                    <div className="flex items-end justify-between border-t border-border pt-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">
                          {summary.totals.itemCount} items
                        </p>
                        <p className="font-display text-lg font-extrabold">
                          {formatMoney(summary.totals.total)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-primary">View bill →</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
