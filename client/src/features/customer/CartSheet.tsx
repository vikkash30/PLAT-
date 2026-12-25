import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { cn, formatMoney } from '@/lib/utils';
import { useCartStore } from '@/store/cart';
import type { CartLine } from '@/types';

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn('text-muted-foreground', strong && 'font-semibold text-foreground')}>{label}</span>
      <span className={cn('font-semibold', strong && 'font-display text-base font-extrabold')}>{value}</span>
    </div>
  );
}

function CartLineRow({ line, currency, locked }: { line: CartLine; currency: string; locked: boolean }) {
  const [draft, setDraft] = useState(line.instructions);

  // The store rewrites a line's key when its instructions change, so resync the
  // local draft whenever the line identity/instructions change underneath us.
  useEffect(() => {
    setDraft(line.instructions);
  }, [line.key, line.instructions]);

  const commitInstructions = () => {
    if (draft.trim() !== line.instructions.trim()) {
      useCartStore.getState().setInstructions(line.key, draft);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{line.name}</p>
          <p className="text-xs text-muted-foreground">{formatMoney(line.price, currency)} each</p>
        </div>
        <button
          type="button"
          disabled={locked}
          onClick={() => useCartStore.getState().remove(line.key)}
          className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
          aria-label={`Remove ${line.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={locked}
            onClick={() => useCartStore.getState().setQuantity(line.key, line.quantity - 1)}
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-6 text-center text-sm font-bold">{line.quantity}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={locked}
            onClick={() => useCartStore.getState().setQuantity(line.key, line.quantity + 1)}
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <span className="font-display text-sm font-extrabold">
          {formatMoney(line.price * line.quantity, currency)}
        </span>
      </div>

      <Textarea
        className="mt-3 text-xs"
        rows={2}
        disabled={locked}
        placeholder="Special instructions (e.g. less spicy, no onions)"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitInstructions}
      />
    </div>
  );
}

/** Bottom-sheet cart with line editing, a live total and the place-order action. */
export function CartSheet({
  open,
  onClose,
  currency,
  taxPercent,
  locked,
  placing,
  onPlaceOrder,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  taxPercent: number;
  locked: boolean;
  placing: boolean;
  onPlaceOrder: () => void;
}) {
  const lines = useCartStore((s) => s.lines);
  const count = useCartStore((s) => s.itemCount());
  const subtotal = useCartStore((s) => s.subtotal());
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const total = subtotal + taxAmount;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your cart"
      description={count > 0 ? `${count} item${count === 1 ? '' : 's'}` : undefined}
      size="md"
    >
      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your cart is empty"
          description="Add something delicious from the menu to get started."
          action={
            <Button variant="outline" size="sm" onClick={onClose}>
              Browse menu
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {lines.map((line) => (
              <CartLineRow key={line.key} line={line} currency={currency} locked={locked} />
            ))}
          </div>

          <div className="space-y-1.5 rounded-xl bg-muted/60 p-4 text-sm">
            <SummaryRow label="Subtotal" value={formatMoney(subtotal, currency)} />
            <SummaryRow label={`Taxes (${taxPercent}%)`} value={formatMoney(taxAmount, currency)} />
            <div className="my-1 border-t border-border" />
            <SummaryRow label="Total" value={formatMoney(total, currency)} strong />
          </div>

          <Button
            className="w-full"
            size="lg"
            loading={placing}
            disabled={locked}
            onClick={onPlaceOrder}
          >
            Place order · {formatMoney(total, currency)}
          </Button>
        </div>
      )}
    </Modal>
  );
}
