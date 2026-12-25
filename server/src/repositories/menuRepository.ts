import { prisma } from '../db/prisma';
import type { MenuCategory, MenuItem, MenuItemWithCategory } from '../domain/types';

/** Data-access for menu categories and items. */

export interface CategoryInput {
  name: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface MenuItemInput {
  categoryId: string;
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  isAvailable?: boolean;
  sortOrder?: number;
}

export const menuRepository = {
  // ── Categories ──────────────────────────────────────────────────────────
  async listCategories(includeInactive = true): Promise<MenuCategory[]> {
    return prisma.menuCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  },

  async findCategoryById(id: string): Promise<MenuCategory | null> {
    return prisma.menuCategory.findUnique({ where: { id } });
  },

  async createCategory(input: CategoryInput): Promise<MenuCategory> {
    return prisma.menuCategory.create({ data: input });
  },

  async updateCategory(id: string, data: Partial<CategoryInput>): Promise<MenuCategory> {
    return prisma.menuCategory.update({ where: { id }, data });
  },

  async deleteCategory(id: string): Promise<void> {
    await prisma.menuCategory.delete({ where: { id } });
  },

  // ── Items ───────────────────────────────────────────────────────────────
  async listItems(opts: { includeUnavailable?: boolean; categoryId?: string } = {}): Promise<MenuItem[]> {
    const { includeUnavailable = true, categoryId } = opts;
    return prisma.menuItem.findMany({
      where: {
        ...(categoryId ? { categoryId } : {}),
        ...(includeUnavailable ? {} : { isAvailable: true }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  },

  async findItemById(id: string): Promise<MenuItem | null> {
    return prisma.menuItem.findUnique({ where: { id } });
  },

  async findItemsByIds(ids: string[]): Promise<MenuItem[]> {
    if (ids.length === 0) return [];
    return prisma.menuItem.findMany({ where: { id: { in: ids } } });
  },

  async createItem(input: MenuItemInput): Promise<MenuItem> {
    return prisma.menuItem.create({ data: input });
  },

  async updateItem(id: string, data: Partial<MenuItemInput>): Promise<MenuItem> {
    return prisma.menuItem.update({ where: { id }, data });
  },

  async deleteItem(id: string): Promise<void> {
    await prisma.menuItem.delete({ where: { id } });
  },

  /** Full public catalogue: active categories with their available items. */
  async publicCatalogue(): Promise<(MenuCategory & { items: MenuItem[] })[]> {
    return prisma.menuCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        items: {
          where: { isAvailable: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
    }) as Promise<(MenuCategory & { items: MenuItem[] })[]>;
  },

  /** Full staff catalogue (includes unavailable items + inactive categories). */
  async staffCatalogue(): Promise<MenuItemWithCategory[]> {
    return prisma.menuItem.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { category: true },
    }) as unknown as Promise<MenuItemWithCategory[]>;
  },
};
