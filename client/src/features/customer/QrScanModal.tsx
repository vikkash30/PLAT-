import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { CameraOff, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { InlineLoader } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

/** Container the library injects its <video>/canvas into. */
const REGION_ID = 'sr-qr-scanner-region';

type Phase = 'starting' | 'scanning' | 'verifying' | 'error';

/**
 * Extracts a table's QR token from whatever the camera decoded. QR codes built
 * by this app encode a deep link (`…/t/<token>`), but we also accept a bare
 * token so hand-made codes keep working.
 */
function extractTableToken(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const match = url.pathname.match(/\/t\/([^/?#]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
  } catch {
    // Not a URL — fall through to a bare-token check.
  }
  return /^[A-Za-z0-9_-]{6,}$/.test(text) ? text : null;
}

/** Turns camera/DOM exceptions into a friendly, actionable message. */
function describeCameraError(err: unknown): string {
  const e = err as { name?: string; message?: string } | undefined;
  const name = e?.name ?? '';
  const message = e?.message ?? '';
  if (name === 'NotAllowedError' || /permission|denied|not allowed/i.test(message)) {
    return 'Camera access was denied. Allow camera permission for this site, then tap Retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || /no camera|not found/i.test(message)) {
    return 'No camera was found on this device. You can still try the demo instead.';
  }
  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    /in use|could not start|not readable/i.test(message)
  ) {
    return 'The camera is already in use by another app. Close it and tap Retry.';
  }
  if (name === 'OverconstrainedError' || /constraint/i.test(message)) {
    return 'This camera can’t be used for scanning. Try another device or the demo.';
  }
  return message || 'We couldn’t start the camera. Please try again.';
}

/**
 * Camera QR scanner. Asks for camera permission, streams the rear camera, reads
 * a table QR code, verifies the token with the backend and hands it back to the
 * caller. Every failure path (denied permission, no camera, bad QR) is handled.
 */
export function QrScanModal({
  open,
  onClose,
  onDetected,
}: {
  open: boolean;
  onClose: () => void;
  onDetected: (qrToken: string) => void;
}) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const stopRef = useRef<Promise<void>>(Promise.resolve());
  const busyRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [phase, setPhase] = useState<Phase>('starting');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  /** Stops + clears the current scanner, serialising access to the camera. */
  const stopScanner = useCallback(() => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      stopRef.current = stopRef.current.then(async () => {
        try {
          if (scanner.isScanning) await scanner.stop();
        } catch {
          /* already stopped */
        }
        try {
          scanner.clear();
        } catch {
          /* element already gone */
        }
      });
    }
    return stopRef.current;
  }, []);

  const handleResult = useCallback(
    async (raw: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setPhase('verifying');
      setError(null);
      await stopScanner();

      const token = extractTableToken(raw);
      if (!token) {
        setPhase('error');
        setError('That QR code is not a table code. Please scan the QR code placed on your table.');
        return;
      }

      try {
        await api.get(`/public/tables/${encodeURIComponent(token)}`);
        onDetectedRef.current(token);
      } catch (err) {
        setPhase('error');
        setError(
          err instanceof ApiError && err.status === 404
            ? 'This table QR code isn’t recognised. Double-check the code or ask a member of staff.'
            : 'We couldn’t verify that QR code. Please try again.',
        );
      }
    },
    [stopScanner],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    busyRef.current = false;
    setPhase('starting');
    setError(null);

    const run = async () => {
      await stopRef.current;
      if (cancelled) return;
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cancelled) return;
        if (!cameras || cameras.length === 0) {
          setPhase('error');
          setError('No camera was found on this device. You can still try the demo instead.');
          return;
        }

        const scanConfig = {
          fps: 10,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.7);
            return { width: size, height: size };
          },
        };
        const onDecode = (text: string) => void handleResult(text);
        const options = {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
        };

        const scanner = new Html5Qrcode(REGION_ID, options);
        scannerRef.current = scanner;
        try {
          await scanner.start({ facingMode: 'environment' }, scanConfig, onDecode, () => undefined);
        } catch {
          if (cancelled) return;
          // Some browsers reject `facingMode`; retry with an explicit camera.
          try {
            scanner.clear();
          } catch {
            /* ignore */
          }
          const fallback = new Html5Qrcode(REGION_ID, options);
          scannerRef.current = fallback;
          await fallback.start(
            cameras[cameras.length - 1].id,
            scanConfig,
            onDecode,
            () => undefined,
          );
        }

        if (cancelled) {
          void stopScanner();
          return;
        }
        setPhase('scanning');
      } catch (err) {
        if (cancelled) return;
        setPhase('error');
        setError(describeCameraError(err));
      }
    };

    // Deferred a tick so React StrictMode's throwaway mount can't double-start
    // the camera (its timer is cleared before it fires).
    const timer = window.setTimeout(() => void run(), 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      void stopScanner();
    };
  }, [open, attempt, handleResult, stopScanner]);

  const retry = () => {
    busyRef.current = false;
    setAttempt((n) => n + 1);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Scan table QR code"
      description="Point your camera at the QR code on your table."
    >
      <div className="space-y-4">
        <div
          className={cn(
            'relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40',
            phase === 'error' && 'hidden',
          )}
        >
          <div id={REGION_ID} className="w-full [&_video]:w-full [&_video]:rounded-xl" />
          {(phase === 'starting' || phase === 'verifying') && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm">
              <InlineLoader label={phase === 'verifying' ? 'Checking the table…' : 'Starting camera…'} />
            </div>
          )}
        </div>

        {phase === 'error' && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-5 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <CameraOff className="h-6 w-6" />
            </span>
            <p className="max-w-sm text-sm font-semibold text-destructive">{error}</p>
            <Button variant="outline" className="gap-2" onClick={retry}>
              <RefreshCw className="h-4 w-4" /> Retry
            </Button>
          </div>
        )}

        {phase === 'scanning' && (
          <p className="text-center text-xs text-muted-foreground">
            Hold steady — the menu opens as soon as the code is read.
          </p>
        )}
      </div>
    </Modal>
  );
}
