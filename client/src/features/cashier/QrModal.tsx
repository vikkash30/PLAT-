import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, InlineLoader } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { api } from '@/lib/api';
import type { RestaurantTable } from '@/types';

interface QrData {
  table: RestaurantTable;
  orderUrl: string;
  dataUrl: string;
}

/** Fetches and previews a table's QR code, with download + print actions. */
export function QrModal({
  table,
  onClose,
}: {
  table: RestaurantTable | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<QrData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!table) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<QrData>(`/cashier/tables/${table.id}/qr`, true)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [table]);

  return (
    <Modal
      open={!!table}
      onClose={onClose}
      size="sm"
      title={table ? `QR code — Table ${table.number}` : 'QR code'}
      description="Print or download this code and place it on the table."
      footer={
        table ? (
          <>
            <a href={`/api/cashier/tables/${table.id}/qr.png`} download className="no-print">
              <Button variant="outline">
                <Download className="h-4 w-4" />
                Download PNG
              </Button>
            </a>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </>
        ) : undefined
      }
    >
      {loading ? (
        <InlineLoader label="Generating QR…" />
      ) : error ? (
        <ErrorState message={error} />
      ) : data ? (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-xl border border-border bg-white p-4">
            <img src={data.dataUrl} alt={`QR code for table ${data.table.number}`} className="h-56 w-56" />
          </div>
          <div className="w-full space-y-1 rounded-lg bg-muted/50 p-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Order URL
            </p>
            <p className="break-all text-xs text-foreground">{data.orderUrl}</p>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
