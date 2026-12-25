import { ChefHat, Lock, Mail, ReceiptText, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/auth';
import { toast } from '@/store/toast';
import { Role } from '@/types';

type StaffPortal = 'kitchen' | 'cashier';

interface PortalConfig {
  /** Roles permitted to sign in to this portal (admins may access both). */
  allowed: Role[];
  /** Landing route after a successful sign-in. */
  home: string;
  title: string;
  subtitle: string;
  panelHeading: string;
  panelBody: string;
  demo: { label: string; email: string; password: string; icon: LucideIcon }[];
}

const PORTALS: Record<StaffPortal, PortalConfig> = {
  kitchen: {
    allowed: [Role.KITCHEN, Role.ADMIN],
    home: '/kitchen',
    title: 'Kitchen sign in',
    subtitle: 'This portal is for kitchen staff only. Cashier accounts are not permitted here.',
    panelHeading: 'Fire the pass from one screen.',
    panelBody:
      'Accept tickets, move every dish through its stages and keep the floor informed — all synchronised in real time.',
    demo: [
      { label: 'Kitchen', email: 'kitchen@restaurant.test', password: 'kitchen123', icon: ChefHat },
      { label: 'Admin', email: 'admin@restaurant.test', password: 'admin123', icon: ShieldCheck },
    ],
  },
  cashier: {
    allowed: [Role.CASHIER, Role.ADMIN],
    home: '/cashier',
    title: 'Cashier sign in',
    subtitle: 'This portal is for cashier staff only. Kitchen accounts are not permitted here.',
    panelHeading: 'Run the floor from one place.',
    panelBody:
      'Live order tracking, consolidated billing, table sessions and QR management — all synchronised in real time.',
    demo: [
      { label: 'Cashier', email: 'cashier@restaurant.test', password: 'cashier123', icon: ReceiptText },
      { label: 'Admin', email: 'admin@restaurant.test', password: 'admin123', icon: ShieldCheck },
    ],
  },
};

/**
 * Staff sign-in. The same component powers both the kitchen (:3001) and cashier
 * (:3002) portals — each instance only accepts its own role(s) and offers the
 * demo credentials relevant to that portal.
 */
export function StaffLoginPage({ portal }: { portal: StaffPortal }) {
  const config = PORTALS[portal];
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const { login, status, user } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const staff = await login(email, password);
      // Block accounts that belong to a different portal (admin is allowed on both).
      if (!config.allowed.includes(staff.role)) {
        useAuthStore.getState().logout();
        toast.error(
          'Wrong portal for this account',
          `A ${staff.role.toLowerCase()} account can’t sign in to the ${portal} portal.`,
        );
        return;
      }
      toast.success(`Welcome back, ${staff.name}`);
      navigate(location.state?.from ?? config.home, { replace: true });
    } catch (err) {
      toast.error('Sign in failed', (err as Error).message);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between bg-gradient-to-br from-primary via-primary to-accent p-10 text-primary-foreground lg:flex">
        <Brand name="Saffron & Sage" subtitle={portal === 'kitchen' ? 'Kitchen Display' : 'Cashier console'} className="[&_p]:text-primary-foreground/80 [&_span]:bg-primary-foreground/15" />
        <div className="space-y-4">
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            {config.panelHeading}
          </h1>
          <p className="max-w-sm text-sm text-primary-foreground/85">{config.panelBody}</p>
        </div>
        <p className="text-xs text-primary-foreground/70">
          Prototype build · SQLite + Express + Socket.IO
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <div className="lg:hidden">
            <Brand name="Saffron & Sage" subtitle="Staff access" />
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{config.title}</h2>
            <p className="text-sm text-muted-foreground">{config.subtitle}</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  autoComplete="username"
                  placeholder="you@restaurant.test"
                  className="pl-9"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </Field>
            <Field label="Password">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={status === 'loading'}>
              Sign in
            </Button>
          </form>

          {user && (
            <p className="text-center text-xs text-muted-foreground">
              Signed in as {user.email}
            </p>
          )}

          <Card>
            <CardContent className="p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Demo credentials · testing only
              </p>
              <div className="grid gap-1.5">
                {config.demo.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => {
                      setEmail(a.email);
                      setPassword(a.password);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-left text-xs transition hover:bg-muted"
                  >
                    <a.icon className="h-4 w-4 text-primary" />
                    <span className="font-semibold">{a.label}</span>
                    <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                      {a.email}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                For local testing only — never use these accounts in production.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
