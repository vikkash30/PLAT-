import { FlaskConical, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Modal } from '@/components/ui/modal';

export interface DemoTable {
  id: string;
  number: number;
  label: string | null;
  seats: number;
  qrToken: string;
}

/**
 * Developer/demo table picker. Kept deliberately separate from the real QR
 * workflow and clearly badged as demo mode so it can't be mistaken for an
 * actual table. Only rendered when the backend exposes demo tables (dev builds).
 */
export function DemoTablesModal({
  open,
  onClose,
  tables,
}: {
  open: boolean;
  onClose: () => void;
  tables: DemoTable[];
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Try the demo"
      description="Open a sample table to explore the customer ordering flow — no QR code needed."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-sm">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">Demo mode.</span> These are sample tables
            for testing only. In a real restaurant customers can only enter by scanning the QR code
            on their own table.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {tables.map((t) => (
            <Link
              key={t.id}
              to={`/t/${t.qrToken}?demo=1`}
              onClick={onClose}
              className="group rounded-xl border border-border bg-card p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-extrabold">
                  {t.label ?? `Table ${t.number}`}
                </span>
                <QrCode className="h-5 w-5 text-muted-foreground transition group-hover:text-primary" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.seats} seats</p>
            </Link>
          ))}
        </div>
      </div>
    </Modal>
  );
}
