import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { toast } from '@/store/toast';
import type { RestaurantTable } from '@/types';

/** Create/edit form for a restaurant table. */
export function TableFormModal({
  open,
  onClose,
  table,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  table: RestaurantTable | null;
  onSaved: () => void;
}) {
  const [number, setNumber] = useState('');
  const [label, setLabel] = useState('');
  const [seats, setSeats] = useState('4');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Reset the form whenever the modal opens.
  useEffect(() => {
    if (!open) return;
    setNumber(table ? String(table.number) : '');
    setLabel(table?.label ?? '');
    setSeats(table ? String(table.seats) : '4');
    setIsActive(table?.isActive ?? true);
  }, [open, table]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedNumber = Number(number);
    if (!Number.isFinite(parsedNumber) || parsedNumber <= 0) {
      toast.error('Invalid table number', 'Enter a positive number.');
      return;
    }
    setSaving(true);
    const payload = {
      number: Math.round(parsedNumber),
      label: label.trim() || undefined,
      seats: seats ? Math.round(Number(seats)) : undefined,
    };
    try {
      if (table) {
        await api.patch(`/cashier/tables/${table.id}`, { ...payload, isActive }, true);
        toast.success('Table updated', `Table ${payload.number} saved`);
      } else {
        await api.post('/cashier/tables', payload, true);
        toast.success('Table added', `Table ${payload.number} created`);
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error('Could not save table', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={table ? `Edit table ${table.number}` : 'Add table'}
      description={table ? 'Update table details.' : 'Create a new table with its own QR code.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="table-form" loading={saving}>
            {table ? 'Save changes' : 'Add table'}
          </Button>
        </>
      }
    >
      <form id="table-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Table number">
          <Input
            type="number"
            min={1}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="e.g. 12"
            required
          />
        </Field>
        <Field label="Label" hint="Optional — e.g. “Window seat”.">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Optional"
          />
        </Field>
        <Field label="Seats">
          <Input
            type="number"
            min={1}
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
          />
        </Field>
        {table && (
          <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
            <span className="text-sm font-semibold">Active</span>
            <Switch checked={isActive} onCheckedChange={setIsActive} label="Active" />
          </div>
        )}
      </form>
    </Modal>
  );
}
