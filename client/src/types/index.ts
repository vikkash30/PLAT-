/**
 * Shared types mirroring the backend domain model.
 * Keeping these in one file makes the API contract explicit on the client.
 */

export const Role = { ADMIN: 'ADMIN', KITCHEN: 'KITCHEN', CASHIER: 'CASHIER' } as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ItemStatus = {
  RECEIVED: 'RECEIVED',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  SERVED: 'SERVED',
} as const;
export type ItemStatus = (typeof ItemStatus)[keyof typeof ItemStatus];

export const ITEM_STATUS_FLOW: ItemStatus[] = [
  ItemStatus.RECEIVED,
  ItemStatus.ACCEPTED,
  ItemStatus.PREPARING,
  ItemStatus.READY,
  ItemStatus.SERVED,
];

export const STATUS_LABEL: Record<ItemStatus, string> = {
  RECEIVED: 'Order Received',
  ACCEPTED: 'Accepted',
  PREPARING: 'Preparing',
  READY: 'Ready',
  SERVED: 'Served',
};

export const STATUS_SHORT: Record<ItemStatus, string> = {
  RECEIVED: 'Received',
  ACCEPTED: 'Accepted',
  PREPARING: 'Preparing',
  READY: 'Ready',
  SERVED: 'Served',
};

export const SessionStatus = { OPEN: 'OPEN', PAID: 'PAID', CLOSED: 'CLOSED' } as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const PaymentMethod = { CASH: 'CASH', UPI: 'UPI', CARD: 'CARD' } as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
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
  category?: MenuCategory;
}

export interface RestaurantTable {
  id: string;
  number: number;
  label: string | null;
  seats: number;
  isActive: boolean;
  qrToken: string;
  orderUrl?: string;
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
}

export interface Order {
  id: string;
  sessionId: string;
  tableId: string;
  orderNumber: number;
  status: ItemStatus;
  notes: string | null;
  subtotal: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  table?: RestaurantTable;
}

export interface Payment {
  id: string;
  sessionId: string;
  amount: number;
  method: PaymentMethod;
  status: string;
  reference: string | null;
  createdAt: string;
}

export interface TableSession {
  id: string;
  tableId: string;
  status: SessionStatus;
  openedAt: string;
  closedAt: string | null;
}

export interface BillTotals {
  itemCount: number;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  paid: number;
  balance: number;
}

export interface SessionDetail {
  restaurantName?: string;
  session: TableSession;
  table: RestaurantTable;
  orders: Order[];
  payments: Payment[];
  totals: BillTotals;
}

export interface ActiveTableSummary {
  session: TableSession;
  table: RestaurantTable;
  orders: Order[];
  totals: BillTotals;
}

export interface BillView extends ActiveTableSummary {
  payments: Payment[];
  upi: { vpa: string; payeeName: string; uri: string } | null;
}

export interface DashboardStats {
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  ongoingOrders: number;
  completedOrdersToday: number;
  pendingPayments: number;
  todaySales: number;
}

export interface PublicConfig {
  restaurantName: string;
  currency: string;
  taxPercent: number;
}

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  price: number;
  imageUrl: string | null;
  quantity: number;
  instructions: string;
}
