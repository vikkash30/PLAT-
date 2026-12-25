import { badRequest, conflict, notFound } from '../domain/errors';
import type { RestaurantTable } from '../domain/types';
import { generateQrToken } from '../utils/ids';
import { tableRepository } from '../repositories/tableRepository';
import { env } from '../config/env';
import QRCode from 'qrcode';
import { realtime } from '../realtime';

export interface TableWithQr extends RestaurantTable {
  /** Deep link the QR code points to (opens the customer portal for this table). */
  orderUrl: string;
}

/**
 * Table lifecycle + QR code management.
 * The QR payload is a URL containing the table's unique `qrToken`; scanning it
 * opens the customer portal already scoped to that table.
 */
export const tableService = {
  buildOrderUrl(qrToken: string): string {
    const base = env.clientUrl.replace(/\/$/, '');
    return `${base}/t/${qrToken}`;
  },

  withQr(table: RestaurantTable): TableWithQr {
    return { ...table, orderUrl: this.buildOrderUrl(table.qrToken) };
  },

  async list(includeInactive = true): Promise<TableWithQr[]> {
    const tables = await tableRepository.list(includeInactive);
    return tables.map((t) => this.withQr(t));
  },

  async getById(id: string): Promise<TableWithQr> {
    const table = await tableRepository.findById(id);
    if (!table) throw notFound('Table not found');
    return this.withQr(table);
  },

  /** Public lookup used when a customer scans a table QR code. */
  async resolveByQrToken(qrToken: string): Promise<{ table: RestaurantTable; restaurantName: string }> {
    const table = await tableRepository.findByQrToken(qrToken);
    if (!table) throw notFound('This table QR code is not recognised');
    if (!table.isActive) throw notFound('This table is currently unavailable');
    return { table, restaurantName: env.restaurantName };
  },

  async create(input: { number: number; label?: string | null; seats?: number }): Promise<TableWithQr> {
    const number = Number(input.number);
    if (!Number.isInteger(number) || number <= 0) throw badRequest('Table number must be a positive integer');
    const existing = await tableRepository.findByNumber(number);
    if (existing) throw conflict(`Table number ${number} already exists`);

    const table = await tableRepository.create({
      number,
      label: input.label?.trim() || `Table ${number}`,
      seats: input.seats && input.seats > 0 ? input.seats : 4,
      qrToken: generateQrToken(),
      isActive: true,
    });
    realtime.tablesUpdated();
    return this.withQr(table);
  },

  async update(
    id: string,
    input: { number?: number; label?: string | null; seats?: number; isActive?: boolean },
  ): Promise<TableWithQr> {
    const existing = await tableRepository.findById(id);
    if (!existing) throw notFound('Table not found');

    if (input.number !== undefined) {
      const clash = await tableRepository.findByNumber(Number(input.number));
      if (clash && clash.id !== id) throw conflict(`Table number ${input.number} already exists`);
    }
    const table = await tableRepository.update(id, {
      ...(input.number !== undefined ? { number: Number(input.number) } : {}),
      ...(input.label !== undefined ? { label: input.label } : {}),
      ...(input.seats !== undefined ? { seats: Number(input.seats) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
    realtime.tablesUpdated();
    return this.withQr(table);
  },

  async setActive(id: string, isActive: boolean): Promise<TableWithQr> {
    return this.update(id, { isActive });
  },

  async regenerateQr(id: string): Promise<TableWithQr> {
    const existing = await tableRepository.findById(id);
    if (!existing) throw notFound('Table not found');
    const table = await tableRepository.update(id, { qrToken: generateQrToken() });
    realtime.tablesUpdated();
    return this.withQr(table);
  },

  /** Renders the table QR code as a PNG data URL for preview/download/print. */
  async qrDataUrl(id: string, size = 512): Promise<string> {
    const table = await this.getById(id);
    return QRCode.toDataURL(table.orderUrl, {
      width: size,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  },

  /** Returns raw PNG bytes (used by the download endpoint). */
  async qrPngBuffer(id: string, size = 1024): Promise<{ buffer: Buffer; filename: string }> {
    const table = await this.getById(id);
    const buffer = await QRCode.toBuffer(table.orderUrl, {
      type: 'png',
      width: size,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    return { buffer, filename: `table-${table.number}-qr.png` };
  },
};
