import { useEffect, useState } from 'react';

/**
 * Customer-portal-only capability probe. Decides — once, at boot — whether the
 * device can render the interactive 3D food models, so every 3D surface can
 * degrade to a real food photo on unsupported hardware or under reduced-motion.
 */
export interface Support3D {
  /** True when a WebGL context can actually be created. */
  webgl: boolean;
  /** The visitor asked the OS to minimise animation. */
  reducedMotion: boolean;
  /** Low-memory mobile devices get a lighter scene. */
  lowMemory: boolean;
}

function detectWebgl(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

export function use3dSupport(): Support3D {
  const [support, setSupport] = useState<Support3D>(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return {
      webgl: detectWebgl(),
      reducedMotion:
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
      lowMemory: typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSupport((s) => ({ ...s, reducedMotion: mq.matches }));
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return support;
}
