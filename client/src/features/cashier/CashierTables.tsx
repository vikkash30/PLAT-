import { useCallback, useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Download,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Store,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/socket';
import { toast } from '@/store/toast';
import { type RestaurantTable } from '@/types';
import { ConfirmModal } from './ConfirmModal';
import { QrModal } from './QrModal';
import { TableFormModal } from './TableFormModal';

type TableRow = RestaurantTable & { orderUrl: string };

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'destructive' | 'success' | 'default';
  onConfirm: () => Promise<void>;
}

export function CashierTables() {
  const [tables, setTables] = useState<TableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TableRow | null>(null);
  const [qrTable, setQrTable] = useState<TableRow | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<{ tables: TableRow[] }>('/cashier/tables', true);
      setTables(data.tables);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useSocketEvent('tables:updated', load);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (table: TableRow) => {
    setEditing(table);
    setFormOpen(true);
  };

  const toggleActive = (table: TableRow) => {
    if (table.isActive) {
      setConfirmState({
        title: `Deactivate table ${table.number}?`,
        description: 'Guests will no longer be able to order from this table until it is reactivated.',
        confirmLabel: 'Deactivate',
        tone: 'destructive',
        onConfirm: async () => {
          await api.patch(`/cashier/tables/${table.id}`, { isActive: false }, true);
          toast.success('Table deactivated', `Table ${table.number} is now inactive`);
          await load();
        },
      });
    } else {
      void (async () => {
        try {
          await api.patch(`/cashier/tables/${table.id}`, { isActive: true }, true);
          toast.success('Table activated', `Table ${table.number} is now active`);
          await load();
        } catch (err) {
          toast.error('Could not activate table', (err as Error).message);
        }
      })();
    }
  };

  const regenerate = (table: TableRow) => {
    setConfirmState({
      title: `Regenerate QR for table ${table.number}?`,
      description: 'The current QR code will stop working and a new one will be generated.',
      confirmLabel: 'Regenerate',
      tone: 'default',
      onConfirm: async () => {
        await api.post(`/cashier/tables/${table.id}/regenerate-qr`, undefined, true);
        toast.success('QR regenerated', `Table ${table.number} has a new code`);
        await load();
      },
    });
  };

  const runConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.onConfirm();
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Tables & QR</h1>
          <p className="text-sm text-muted-foreground">
            Manage the floor plan and print table QR codes for guest ordering.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add table
          </Button>
        </div>
      </header>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No tables yet"
          description="Add your first table to generate its guest ordering QR code."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add table
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <Card key={table.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl font-extrabold">Table {table.number}</p>
                    <p className="text-xs text-muted-foreground">
                      {table.label ? `${table.label} · ` : ''}
                      {table.seats} seats
                    </p>
                  </div>
                  <Badge variant={table.isActive ? 'success' : 'secondary'}>
                    {table.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="flex items-center justify-center rounded-xl border border-border bg-white p-3">
                  <QRCodeCanvas value={table.orderUrl} size={96} />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(table)}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setQrTable(table)}>
                    <Eye className="h-4 w-4" />
                    View QR
                  </Button>
                  <a href={`/api/cashier/tables/${table.id}/qr.png`} download>
                    <Button variant="outline" size="sm" className="w-full">
                      <Download className="h-4 w-4" />
                      Download
                    </Button>
                  </a>
                  <Button variant="outline" size="sm" onClick={() => regenerate(table)}>
                    <RefreshCw className="h-4 w-4" />
                    Regenerate
                  </Button>
                  <Button
                    variant={table.isActive ? 'subtle' : 'success'}
                    size="sm"
                    className="col-span-2"
                    onClick={() => toggleActive(table)}
                  >
                    <Power className="h-4 w-4" />
                    {table.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <TableFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        table={editing}
        onSaved={load}
      />

      <QrModal table={qrTable} onClose={() => setQrTable(null)} />

      <ConfirmModal
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        onConfirm={runConfirm}
        loading={confirmLoading}
      >
        <p className="text-sm text-muted-foreground">
          This will update the table layout immediately for all staff.
        </p>
      </ConfirmModal>
    </div>
  );
}
