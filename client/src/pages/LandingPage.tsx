import { ChefHat, FlaskConical, QrCode, ReceiptText, ScanLine, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '@/components/Brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DemoTablesModal, type DemoTable } from '@/features/customer/DemoTablesModal';
import { QrScanModal } from '@/features/customer/QrScanModal';
import { api } from '@/lib/api';
import type { PublicConfig } from '@/types';

const FEATURES = [
  { icon: QrCode, title: 'Scan to order', body: 'Each table has a unique QR code — no app, no login.' },
  { icon: ChefHat, title: 'Kitchen display', body: 'Item-level updates keep the kitchen in control.' },
  { icon: ReceiptText, title: 'Live billing', body: 'One consolidated bill per table session.' },
  { icon: Sparkles, title: 'Realtime everywhere', body: 'Statuses sync across every portal instantly.' },
];

/**
 * Customer-facing entry point. The primary action is scanning the table's QR
 * code; a clearly-labelled demo picker is offered as a secondary action in
 * development builds only. Staff sign-in lives in the separate staff portals.
 */
export function LandingPage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [tables, setTables] = useState<DemoTable[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    void api.get<PublicConfig>('/public/config').then(setConfig).catch(() => undefined);
    // Dev-only endpoint; empty in production, which hides the demo action.
    void api
      .get<{ tables: DemoTable[] }>('/public/demo/tables')
      .then((d) => setTables(d.tables))
      .catch(() => setTables([]));
  }, []);

  const name = config?.restaurantName ?? 'Saffron & Sage';

  const openTable = (qrToken: string) => {
    setScanOpen(false);
    setDemoOpen(false);
    navigate(`/t/${qrToken}`);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(55% 45% at 82% 8%, rgba(32,214,107,0.20), transparent 62%),' +
            'radial-gradient(50% 50% at 5% 95%, rgba(233,154,53,0.14), transparent 66%)',
        }}
      />
      <div className="sr-veil pointer-events-none absolute inset-0" />
      <header className="relative mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Brand name={name} subtitle="Table ordering" />
        <Badge variant="secondary" className="gap-1.5">
          <Sparkles className="h-3.5 w-3.5" /> No app · no login
        </Badge>
      </header>

      <main className="relative mx-auto max-w-5xl px-5 pb-20">
        <section className="grid items-center gap-8 py-8 lg:grid-cols-2">
          <div className="space-y-5">
            <Badge variant="default" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> QR table ordering · realtime
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Scan. Order. Track. <span className="text-primary">Serve.</span>
            </h1>
            <p className="max-w-md text-muted-foreground">
              Order from your table in seconds, watch each dish move from the kitchen to your
              table in real time, and settle one consolidated bill at the end.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" className="gap-2" onClick={() => setScanOpen(true)}>
                <ScanLine className="h-4 w-4" /> Scan Table QR Code
              </Button>
              {tables.length > 0 && (
                <Button
                  variant="outline"
                  size="lg"
                  className="gap-2"
                  onClick={() => setDemoOpen(true)}
                >
                  <FlaskConical className="h-4 w-4" /> Try Demo
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Your table&rsquo;s QR code opens its own menu — no app, no login required.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-white/10 bg-card/60 p-4 shadow-card backdrop-blur"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <f.icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-display font-bold">{f.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <QrScanModal open={scanOpen} onClose={() => setScanOpen(false)} onDetected={openTable} />
      <DemoTablesModal open={demoOpen} onClose={() => setDemoOpen(false)} tables={tables} />
    </div>
  );
}
