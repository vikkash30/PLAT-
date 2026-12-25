/// <reference types="vite/client" />

/**
 * Which portal this dev/build targets. Selected per dev server via the
 * VITE_PORTAL environment variable (see client/package.json scripts).
 */
interface ImportMetaEnv {
  readonly VITE_PORTAL?: 'customer' | 'kitchen' | 'cashier';
  readonly VITE_BACKEND_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
