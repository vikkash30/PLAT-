import dotenv from 'dotenv';
import path from 'path';

// Load server/.env regardless of the process CWD.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function required(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

// The customer portal is the canonical "client" origin (QR links point here);
// the kitchen/cashier portals are served from their own dev ports in parallel.
const clientUrl = (process.env.CLIENT_URL ?? 'http://localhost:3000').replace(/\/$/, '');

// Every portal connects to this one backend. CORS/socket origins must include
// all three front-end dev servers so any portal can talk to the API directly.
const clientOrigins = Array.from(
  new Set([
    clientUrl,
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:3002',
  ]),
);

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 5000),
  clientUrl,
  clientOrigins,
  jwtSecret: required('JWT_SECRET', 'dev-super-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  restaurantName: process.env.RESTAURANT_NAME ?? 'Saffron & Sage',
  currency: process.env.CURRENCY ?? 'INR',
  /** Tax / service charge applied on the subtotal, in percent. */
  taxPercent: Number(process.env.TAX_PERCENT ?? 5),
  /** Reserved for future dynamic-UPI QR payments. Leave empty to disable. */
  upiVpa: process.env.UPI_VPA ?? '',
  upiPayeeName: process.env.UPI_PAYEE_NAME ?? 'Saffron & Sage',
};
