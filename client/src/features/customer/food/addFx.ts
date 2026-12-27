import { create } from 'zustand';

/**
 * Presentation-only store for the "fly into a takeaway box" add-to-cart effect.
 * It never touches the cart itself — the real cart lives in store/cart.ts and is
 * updated by the caller; this only plays the animation.
 */
export interface Flyer {
  id: number;
  imageUrl: string | null;
  accent: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

interface AddFxState {
  flyer: Flyer | null;
  play: (input: { sourceEl?: HTMLElement | null; imageUrl?: string | null; accent: string }) => void;
  clear: () => void;
}

let seq = 0;

function centerOf(el: Element | null): { x: number; y: number } | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export const useAddFxStore = create<AddFxState>((set, get) => ({
  flyer: null,

  play({ sourceEl, imageUrl, accent }) {
    if (typeof window === 'undefined') return;
    const from =
      centerOf(sourceEl ?? null) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const to =
      centerOf(document.getElementById('nav-cart-btn')) ?? { x: window.innerWidth - 72, y: 40 };

    const id = (seq += 1);
    set({ flyer: { id, imageUrl: imageUrl ?? null, accent, from, to } });
    window.setTimeout(() => {
      if (get().flyer?.id === id) set({ flyer: null });
    }, 1500);
  },

  clear() {
    set({ flyer: null });
  },
}));

/** Convenience trigger used by menu cards and the detail modal. */
export function flyToCart(sourceEl: HTMLElement | null, item: { imageUrl: string | null; accent: string }) {
  useAddFxStore.getState().play({ sourceEl, imageUrl: item.imageUrl, accent: item.accent });
}
