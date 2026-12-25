import { prisma } from '../db/prisma';
import { SessionStatus } from '../domain/constants';
import type { SessionStatus as SessionStatusType } from '../domain/constants';
import type { SessionWithTable, TableSession } from '../domain/types';

/** Data-access for table sessions (the bill-consolidation boundary). */

export const sessionRepository = {
  async create(tableId: string): Promise<TableSession> {
    return prisma.tableSession.create({
      data: { tableId, status: SessionStatus.OPEN },
    }) as unknown as Promise<TableSession>;
  },

  async findById(id: string): Promise<TableSession | null> {
    return prisma.tableSession.findUnique({ where: { id } }) as unknown as Promise<TableSession | null>;
  },

  async findByIdWithTable(id: string): Promise<SessionWithTable | null> {
    return prisma.tableSession.findUnique({
      where: { id },
      include: { table: true },
    }) as unknown as Promise<SessionWithTable | null>;
  },

  /** The single OPEN session for a table, if any (one session per table at a time). */
  async findOpenByTableId(tableId: string): Promise<TableSession | null> {
    return prisma.tableSession.findFirst({
      where: { tableId, status: SessionStatus.OPEN },
      orderBy: { openedAt: 'desc' },
    }) as unknown as Promise<TableSession | null>;
  },

  async findLatestByTableId(tableId: string): Promise<TableSession | null> {
    return prisma.tableSession.findFirst({
      where: { tableId },
      orderBy: { openedAt: 'desc' },
    }) as unknown as Promise<TableSession | null>;
  },

  async listByStatus(status: SessionStatusType): Promise<SessionWithTable[]> {
    return prisma.tableSession.findMany({
      where: { status },
      orderBy: { openedAt: 'desc' },
      include: { table: true },
    }) as unknown as Promise<SessionWithTable[]>;
  },

  async updateStatus(id: string, status: SessionStatusType, closedAt?: Date | null): Promise<TableSession> {
    return prisma.tableSession.update({
      where: { id },
      data: { status, ...(closedAt !== undefined ? { closedAt } : {}) },
    }) as unknown as Promise<TableSession>;
  },

  async countByStatus(status: SessionStatusType): Promise<number> {
    return prisma.tableSession.count({ where: { status } });
  },
};
