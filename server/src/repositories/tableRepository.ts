import { prisma } from '../db/prisma';
import type { RestaurantTable } from '../domain/types';

/** Data-access for restaurant tables and their QR tokens. */

export interface CreateTableInput {
  number: number;
  label?: string | null;
  seats: number;
  qrToken: string;
  isActive?: boolean;
}

export const tableRepository = {
  async list(includeInactive = true): Promise<RestaurantTable[]> {
    return prisma.restaurantTable.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { number: 'asc' },
    });
  },

  async findById(id: string): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({ where: { id } });
  },

  async findByNumber(number: number): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({ where: { number } });
  },

  async findByQrToken(qrToken: string): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({ where: { qrToken } });
  },

  async create(input: CreateTableInput): Promise<RestaurantTable> {
    return prisma.restaurantTable.create({ data: input });
  },

  async update(
    id: string,
    data: Partial<{ number: number; label: string | null; seats: number; isActive: boolean; qrToken: string }>,
  ): Promise<RestaurantTable> {
    return prisma.restaurantTable.update({ where: { id }, data });
  },

  async countActive(): Promise<number> {
    return prisma.restaurantTable.count({ where: { isActive: true } });
  },
};
