import { useCallback, useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { CircleCheckBig, Receipt, Smartphone } from 'lucide-react';
import { StatusPill } from '@/components/StatusPill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState, InlineLoader } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { SegmentedControl } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { formatMoney, formatTime } from '@/lib/utils';
import { toast } from '@/store/toast';
import { PaymentMethod, SessionStatus, type BillView } from '@/types';

const METHOD_OPTIONS = [
  { value: PaymentMethod.CASH, label: 'Cash' },
  { value: PaymentMethod.UPI, label: 'UPI' },
  { value: PaymentMethod.CARD, label: 'Card' },
];

function TotalsRow({
  label,
  value,
  emphasis = false,
  tone,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
  tone?: 'success' | 'warning';
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={emphasis ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span
        className={
          'font-semibold ' +
          (tone === 'success'
            ? 'text-success'
            : tone === 'warning'
              ? 'text-warning-foreground'
              : emphasis
                ? 'text-foreground'
                : 'text-foreground')
        }
      >
        {value}
      </span>
    </div>
  );
}

export function BillDrawer({
  sessionId,
  onClose,
  onChanged,
}: {
  sessionId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [bill, setBill] = useState<BillView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [paying, setPaying] = useState(false);
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<BillView>(`/cashier/sessions/${sessionId}/bill`, true);
      setBill(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const settled = !!bill && bill.totals.balance <= 0;
  const sessionPaid = bill?.session.status === SessionStatus.PAID;

  const handlePay = async () => {
    if (!bill) return;
    setPaying(true);
    try {
      const updated = await api.post<BillView>(
        `/cashier/sessions/${sessionId}/pay`,
        { method },
        true,
      );
      setBill(updated);
      toast.success('Payment recorded', `${formatMoney(updated.totals.paid)} · ${method}`);
      onChanged();
    } catch (err) {
      toast.error('Payment failed', (err as Error).message);
    } finally {
      setPaying(false);
    }
  };

  const handleClose = async () => {
    if (!bill) return;
    setClosing(true);
    try {
      await api.post<BillView>(`/cashier/sessions/${sessionId}/close`, undefined, true);
      toast.success('Session closed', `Table ${bill.table.number} is now free`);
      onChanged();
      onClose();
    } catch (err) {
      toast.error('Could not close session', (err as Error).message);
    } finally {
      setClosing(false);
    }
  };

  const footer = bill ? (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <SegmentedControl
        options={METHOD_OPTIONS}
        value={method}
        onChange={setMethod}
        className="w-full sm:w-auto"
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="default"
          onClick={handlePay}
          loading={paying}
          disabled={settled || sessionPaid}
        >
          <Receipt className="h-4 w-4" />
          Mark as paid
        </Button>
        <Button
          variant="success"
          onClick={handleClose}
          loading={closing}
          disabled={!settled}
        >
          <CircleCheckBig className="h-4 w-4" />
          Close session
        </Button>
      </div>
    </div>
  ) : undefined;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={bill ? `Table ${bill.table.number} — Bill` : 'Bill'}
      description={
        bill
          ? `${bill.totals.itemCount} items · opened ${formatTime(bill.session.openedAt)}`
          : 'Consolidated bill for this session'
      }
      footer={footer}
    >
      {loading ? (
        <InlineLoader label="Loading bill…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : bill ? (
        <div className="space-y-5">
          {/* Orders + items */}
          <div className="space-y-4">
            {bill.orders.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                No orders placed yet for this session.
              </p>
            ) : (
              bill.orders.map((order) => (
                <div key={order.id} className="rounded-xl border border-border">
                  <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                    <span className="text-sm font-bold">Order #{order.orderNumber}</span>
                    <span className="text-xs text-muted-foreground">{formatTime(order.createdAt)}</span>
                  </div>
                  <ul className="divide-y divide-border">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{item.nameSnapshot}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.quantity} × {formatMoney(item.priceSnapshot)}
                          </p>
                        </div>
                        <StatusPill status={item.status} />
                        <span className="w-20 text-right text-sm font-semibold">
                          {formatMoney(item.priceSnapshot * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>

          {/* Payments history */}
          {bill.payments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Payments
              </p>
              <ul className="space-y-1.5">
                {bill.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <Badge variant="info">{p.method}</Badge>
                      <span className="text-muted-foreground">{formatTime(p.createdAt)}</span>
                    </span>
                    <span className="font-semibold">{formatMoney(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Totals */}
          <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
            <TotalsRow label="Subtotal" value={formatMoney(bill.totals.subtotal)} />
            <TotalsRow
              label={`Taxes (${bill.totals.taxPercent}%)`}
              value={formatMoney(bill.totals.taxAmount)}
            />
            <div className="border-t border-border pt-2">
              <TotalsRow label="Total" value={formatMoney(bill.totals.total)} emphasis />
            </div>
            <TotalsRow label="Paid" value={formatMoney(bill.totals.paid)} tone="success" />
            <TotalsRow
              label="Balance"
              value={formatMoney(bill.totals.balance)}
              tone={bill.totals.balance > 0 ? 'warning' : 'success'}
            />
            {(sessionPaid || settled) && (
              <div className="flex items-center gap-2 pt-1 text-sm font-semibold text-success">
                <CircleCheckBig className="h-4 w-4" />
                Fully paid
              </div>
            )}
          </div>

          {/* Dynamic UPI demo QR */}
          {bill.upi && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4">
              <div className="rounded-lg bg-white p-3">
                <QRCodeCanvas value={bill.upi.uri} size={160} />
              </div>
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <Smartphone className="h-4 w-4 text-primary" />
                Dynamic UPI (demo)
              </p>
              <p className="text-xs text-muted-foreground">
                {bill.upi.vpa} · {bill.upi.payeeName}
              </p>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
