import { badRequest, notFound } from '../domain/errors';
import type { MenuCategory, MenuItem, MenuItemWithCategory } from '../domain/types';
import {
  menuRepository,
  type CategoryInput,
  type MenuItemInput,
} from '../repositories/menuRepository';
import { realtime } from '../realtime';

/**
 * Menu catalogue: public (customer) reads and staff writes.
 * Any mutation broadcasts `menu:updated` so customers reflect availability
 * changes immediately (unavailable items disappear from their menu).
 */
export const catalogService = {
  async getPublicCatalogue(): Promise<(MenuCategory & { items: MenuItem[] })[]> {
    return menuRepository.publicCatalogue();
  },

  async getStaffCatalogue(): Promise<MenuItemWithCategory[]> {
    return menuRepository.staffCatalogue();
  },

  async getCategories(): Promise<MenuCategory[]> {
    return menuRepository.listCategories(true);
  },

  async createCategory(input: CategoryInput): Promise<MenuCategory> {
    const name = input.name?.trim();
    if (!name) throw badRequest('Category name is required');
    const category = await menuRepository.createCategory({ ...input, name });
    realtime.menuUpdated();
    return category;
  },

  async updateCategory(id: string, input: Partial<CategoryInput>): Promise<MenuCategory> {
    const existing = await menuRepository.findCategoryById(id);
    if (!existing) throw notFound('Category not found');
    const category = await menuRepository.updateCategory(id, input);
    realtime.menuUpdated();
    return category;
  },

  async deleteCategory(id: string): Promise<void> {
    const existing = await menuRepository.findCategoryById(id);
    if (!existing) throw notFound('Category not found');
    await menuRepository.deleteCategory(id);
    realtime.menuUpdated();
  },

  async createItem(input: MenuItemInput): Promise<MenuItem> {
    if (!input.name?.trim()) throw badRequest('Item name is required');
    if (!input.categoryId) throw badRequest('Category is required');
    if (!Number.isInteger(input.price) || input.price < 0) {
      throw badRequest('Price must be a non-negative integer (in the smallest currency unit)');
    }
    const category = await menuRepository.findCategoryById(input.categoryId);
    if (!category) throw badRequest('Category does not exist');

    const item = await menuRepository.createItem({ ...input, name: input.name.trim() });
    realtime.menuUpdated();
    return item;
  },

  async updateItem(id: string, input: Partial<MenuItemInput>): Promise<MenuItem> {
    const existing = await menuRepository.findItemById(id);
    if (!existing) throw notFound('Menu item not found');
    if (input.price !== undefined && (!Number.isInteger(input.price) || input.price < 0)) {
      throw badRequest('Price must be a non-negative integer');
    }
    const item = await menuRepository.updateItem(id, input);
    realtime.menuUpdated();
    return item;
  },

  async setAvailability(id: string, isAvailable: boolean): Promise<MenuItem> {
    const existing = await menuRepository.findItemById(id);
    if (!existing) throw notFound('Menu item not found');
    const item = await menuRepository.updateItem(id, { isAvailable });
    realtime.menuUpdated();
    return item;
  },

  async deleteItem(id: string): Promise<void> {
    const existing = await menuRepository.findItemById(id);
    if (!existing) throw notFound('Menu item not found');
    await menuRepository.deleteItem(id);
    realtime.menuUpdated();
  },
};
