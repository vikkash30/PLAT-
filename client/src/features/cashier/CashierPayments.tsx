import { useCallback, useEffect, useState } from 'react';
import { Banknote, CreditCard, Receipt, RefreshCw, Smartphone, Wallet } from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/socket';
import { formatDateTime, formatMoney } from '@/lib/utils';
import { PaymentMethod, type Payment } from '@/types';

interface PaymentsResponse {
  payments: Payment[];
  total: number;
  from: string;
  to: string;
}

const METHOD_STYLE: Record<PaymentMethod, { label: string; icon: typeof Wallet; variant: 'success' | 'info' | 'default' }> = {
  CASH: { label: 'Cash', icon: Banknote, variant: 'success' },
  UPI: { label: 'UPI', icon: Smartphone, variant: 'info' },
  CARD: { label: 'Card', icon: CreditCard, variant: 'default' },
};

export function CashierPayments() {
  const [data, setData] = useState<PaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.get<PaymentsResponse>('/cashier/payments', true);
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useSocketEvent('payment:new', load);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Payments</h1>
          <p className="text-sm text-muted-foreground">
            Today&apos;s payment history across cash, UPI and card.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Today's total"
          value={data ? formatMoney(data.total) : '—'}
          icon={Wallet}
          tone="primary"
          hint={data ? `${data.payments.length} payments` : undefined}
        />
        <StatCard
          label="Cash"
          value={data ? formatMoney(sumBy(data.payments, PaymentMethod.CASH)) : '—'}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label="Digital (UPI + Card)"
          value={
            data
              ? formatMoney(
                  sumBy(data.payments, PaymentMethod.UPI) + sumBy(data.payments, PaymentMethod.CARD),
                )
              : '—'
          }
          icon={Smartphone}
          tone="info"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {error ? (
            <div className="p-5">
              <ErrorState message={error} onRetry={load} />
            </div>
          ) : loading ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : !data || data.payments.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Receipt className="h-6 w-6" />}
                title="No payments yet"
                description="Payments recorded at the till will appear here throughout the day."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-5 py-3 font-semibold">Time</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Method</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.payments.map((p) => {
                    const style = METHOD_STYLE[p.method] ?? METHOD_STYLE.CASH;
                    const Icon = style.icon;
                    return (
                      <tr key={p.id} className="transition hover:bg-muted/40">
                        <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                          {formatDateTime(p.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 font-semibold">
                          {formatMoney(p.amount)}
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant={style.variant}>
                            <Icon className="h-3.5 w-3.5" />
                            {style.label}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant={p.status === 'FAILED' ? 'destructive' : 'secondary'}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="max-w-[220px] truncate px-5 py-3 font-mono text-xs text-muted-foreground">
                          {p.reference ?? '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        This is basic payment history kept for the prototype — no external gateway is connected.
      </p>
    </div>
  );
}

function sumBy(payments: Payment[], method: PaymentMethod): number {
  return payments.filter((p) => p.method === method).reduce((acc, p) => acc + p.amount, 0);
}
