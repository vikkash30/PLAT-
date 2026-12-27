import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Customer-portal-only preference: lets a visitor turn the 3D food models off
 * (e.g. to save battery on an older phone). When disabled every 3D surface
 * falls back to the real food photograph.
 */
interface Pref3dState {
  enabled: boolean;
  toggle: () => void;
}

export const usePrefers3d = create<Pref3dState>()(
  persist(
    (set, get) => ({
      enabled: true,
      toggle: () => set({ enabled: !get().enabled }),
    }),
    { name: 'sr.pref3d', storage: createJSONStorage(() => localStorage) },
  ),
);
