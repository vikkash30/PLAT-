import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role, StaffUser } from '@/types';

interface AuthState {
  token: string | null;
  user: StaffUser | null;
  status: 'idle' | 'loading';
  error: string | null;
  login: (email: string, password: string) => Promise<StaffUser>;
  logout: () => void;
  refresh: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

/**
 * Staff session. Only the JWT + profile are persisted; all real data lives in
 * the backend (localStorage is never used as a database).
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      status: 'idle',
      error: null,

      async login(email, password) {
        set({ status: 'loading', error: null });
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data?.error ?? 'Unable to sign in');
          set({ token: data.token, user: data.user, status: 'idle', error: null });
          return data.user as StaffUser;
        } catch (err) {
          set({ status: 'idle', error: (err as Error).message });
          throw err;
        }
      },

      logout() {
        set({ token: null, user: null, error: null });
      },

      async refresh() {
        const { token } = get();
        if (!token) return;
        try {
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) throw new Error('session expired');
          const data = await res.json();
          set({ user: data.user });
        } catch {
          set({ token: null, user: null });
        }
      },

      hasRole(...roles) {
        const role = get().user?.role;
        return !!role && roles.includes(role);
      },
    }),
    {
      name: 'sr.auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    },
  ),
);
