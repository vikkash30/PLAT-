import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CartLine } from '@/types';

interface CartState {
  sessionId: string | null;
  lines: CartLine[];
  /** Binds the cart to a session; clears it if the session changes. */
  bindSession: (sessionId: string) => void;
  add: (item: { menuItemId: string; name: string; price: number; imageUrl: string | null }, qty?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  setInstructions: (key: string, instructions: string) => void;
  remove: (key: string) => void;
  clear: () => void;
  itemCount: () => number;
  subtotal: () => number;
}

const lineKey = (menuItemId: string, instructions: string) =>
  `${menuItemId}::${instructions.trim()}`;

/**
 * Customer cart. Persisted in sessionStorage (a convenience draft only — the
 * authoritative order is always written to the backend on submit).
 */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      sessionId: null,
      lines: [],

      bindSession(sessionId) {
        if (get().sessionId !== sessionId) {
          set({ sessionId, lines: [] });
        }
      },

      add(item, qty = 1) {
        const key = lineKey(item.menuItemId, '');
        const lines = [...get().lines];
        const existing = lines.find((l) => l.key === key);
        if (existing) {
          existing.quantity += qty;
        } else {
          lines.push({
            key,
            menuItemId: item.menuItemId,
            name: item.name,
            price: item.price,
            imageUrl: item.imageUrl,
            quantity: qty,
            instructions: '',
          });
        }
        set({ lines });
      },

      setQuantity(key, quantity) {
        const lines = get()
          .lines.map((l) =>
            l.key === key ? { ...l, quantity: Math.max(0, Math.min(50, quantity)) } : l,
          )
          .filter((l) => l.quantity > 0);
        set({ lines });
      },

      setInstructions(key, instructions) {
        const line = get().lines.find((l) => l.key === key);
        if (!line) return;
        const newKey = lineKey(line.menuItemId, instructions);
        const lines = get().lines.map((l) =>
          l.key === key ? { ...l, key: newKey, instructions } : l,
        );
        set({ lines });
      },

      remove(key) {
        set({ lines: get().lines.filter((l) => l.key !== key) });
      },

      clear() {
        set({ lines: [] });
      },

      itemCount() {
        return get().lines.reduce((sum, l) => sum + l.quantity, 0);
      },

      subtotal() {
        return get().lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
      },
    }),
    {
      name: 'sr.cart',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
