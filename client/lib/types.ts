// ─────────────────────────────────────────────────────────────────────────────
// TypeScript interfaces that mirror the Mongoose schemas defined in Phase 1.
// Using populated types (objects, not ObjectIds) because the API response
// from GET /api/orders always runs .populate() on retailerId and items.productId.
// ─────────────────────────────────────────────────────────────────────────────

export type OrderStatus = 'PENDING' | 'PROCESSING' | 'DELIVERED';

export interface User {
  _id: string;
  name: string;
  phone: string;
  role: 'RETAILER' | 'ADMIN';
}

export interface Product {
  _id: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  weight?: string;
  imageUrl?: string;
  aliases: string[];
  inStock: boolean;
  isActive?: boolean;
}

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  deliveredOrders: number;
  totalRevenue: number;
  retailerCount: number;
  activeProductCount: number;
}

export interface AdminRetailer {
  _id: string;
  name: string;
  phone: string;
  address?: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface OrderItem {
  productId: Product | string; // populated = Product object; fallback = raw ID string
  quantity: number;
  priceAtPurchase: number;
}

export interface Order {
  _id: string;
  retailerId: User | string; // populated = User object; fallback = raw ID string
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}
