import type { ItemStatus, PaymentMethod, PaymentStatus, Role, SessionStatus } from './constants';

/**
 * Plain domain entities.
 *
 * These are decoupled from Prisma's generated types on purpose: services and
 * controllers depend only on these shapes, so replacing the persistence layer
 * (e.g. with Supabase) does not ripple into business logic.
 */

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Includes the password hash — only ever used by the auth service. */
export interface StaffUserWithSecret extends StaffUser {
  passwordHash: string;
}

export interface RestaurantTable {
  id: string;
  number: number;
  label: string | null;
  seats: number;
  isActive: boolean;
  qrToken: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TableSession {
  id: string;
  tableId: string;
  status: SessionStatus;
  openedAt: Date;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number;
  quantity: number;
  instructions: string | null;
  status: ItemStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  sessionId: string;
  tableId: string;
  orderNumber: number;
  status: ItemStatus;
  notes: string | null;
  clientToken: string;
  subtotal: number;
  createdAt: Date;
  updatedAt: Date;
  items?: OrderItem[];
}

export interface Payment {
  id: string;
  sessionId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  createdAt: Date;
}

/** Convenience composites used across services. */
export interface SessionWithTable extends TableSession {
  table: RestaurantTable;
}

export interface OrderWithRelations extends Order {
  items: OrderItem[];
  table: RestaurantTable;
}

export interface MenuItemWithCategory extends MenuItem {
  category: MenuCategory;
}
