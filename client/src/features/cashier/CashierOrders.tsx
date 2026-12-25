import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Clock, Inbox, ReceiptText, RefreshCw, Utensils } from 'lucide-react';
import { StatusPill } from '@/components/StatusPill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/socket';
import { formatMoney, formatTime } from '@/lib/utils';
import { SessionStatus, type ActiveTableSummary } from '@/types';
import { BillDrawer } from './BillDrawer';

export function CashierOrders() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ActiveTableSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<{ tables: ActiveTableSummary[] }>('/cashier/sessions/active', true);
      setSessions(data.tables);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useSocketEvent('order:new', load);
  useSocketEvent('order:updated', load);
  useSocketEvent('order:itemUpdated', load);
  useSocketEvent('session:updated', load);
  useSocketEvent('payment:new', load);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Orders & Billing</h1>
          <p className="text-sm text-muted-foreground">
            Open sessions across the floor. Tap a table to review and settle its bill.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </header>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-6 w-6" />}
          title="No open sessions"
          description="There are no active table sessions to bill right now."
          action={
            <Button variant="outline" onClick={() => navigate('/cashier/tables')}>
              Manage tables
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sessions.map((summary) => {
            const paid =
              summary.session.status === SessionStatus.PAID || summary.totals.balance <= 0;
            return (
              <Card
                key={summary.session.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(summary.session.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedId(summary.session.id);
                }}
                className="cursor-pointer transition hover:border-primary/40 hover:shadow-card"
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-2xl font-extrabold">Table {summary.table.number}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        Opened {formatTime(summary.session.openedAt)}
                        {summary.table.label ? ` · ${summary.table.label}` : ''}
                      </p>
                    </div>
                    <Badge variant={paid ? 'success' : 'warning'}>{paid ? 'Paid' : 'Unpaid'}</Badge>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4" />
                      {summary.orders.length} orders
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Utensils className="h-4 w-4" />
                      {summary.totals.itemCount} items
                    </span>
                  </div>

                  {/* Every order with its items, quantities and prices */}
                  <div className="space-y-3">
                    {summary.orders.map((order) => (
                      <div key={order.id} className="rounded-lg border border-border bg-muted/30 p-3">
                        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          Order #{order.orderNumber} · {formatTime(order.createdAt)}
                        </p>
                        <ul className="space-y-1">
                          {order.items.map((item) => (
                            <li key={item.id} className="flex items-center gap-2 text-sm">
                              <span className="min-w-0 flex-1 truncate">{item.nameSnapshot}</span>
                              <span className="text-xs text-muted-foreground">
                                {item.quantity} × {formatMoney(item.priceSnapshot)}
                              </span>
                              <StatusPill status={item.status} showIcon={false} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Total</p>
                      <p className="font-display text-xl font-extrabold">
                        {formatMoney(summary.totals.total)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      <ReceiptText className="h-4 w-4" />
                      View bill
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {selectedId && (
        <BillDrawer
          sessionId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}
