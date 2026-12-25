import { randomBytes, randomUUID } from 'crypto';

/** Opaque token used as a table's public QR identifier. */
export function generateQrToken(): string {
  return randomBytes(9).toString('hex');
}

/** Idempotency token for order submission (prevents duplicate orders). */
export function generateClientToken(): string {
  return randomUUID();
}

/** Short human-readable bill reference, e.g. BILL-8F3A21. */
export function generateBillReference(): string {
  return `BILL-${randomBytes(3).toString('hex').toUpperCase()}`;
}
