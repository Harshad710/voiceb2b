// ─────────────────────────────────────────────────────────────────────────────
// Thin API layer — all fetch() calls live here, NOT in components.
// Components import these functions and only deal with the data they receive.
//
// Auth:
//   Admin calls attach a Bearer token from localStorage.
//   getAdminToken() is the single place that reads the token — if we ever
//   switch to httpOnly cookies or a different store, only this file changes.
// ─────────────────────────────────────────────────────────────────────────────

import { AdminRetailer, AdminStats, Order, OrderStatus, Product } from './types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_URL is not set. Add it to client/.env.local'
  );
}

/**
 * Returns the stored admin JWT or null if not logged in.
 * Only available in the browser (localStorage is not available on the server).
 */
function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('admin_token');
}

/**
 * Builds the Authorization header for admin API calls.
 * Returns an empty object if no token is present so the spread still works.
 */
function adminAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Fetches all orders (admin view — all retailers).
 * The server populates retailerId and items.productId automatically.
 * Requires a valid admin JWT — the backend will return 401/403 without one.
 */
export async function fetchOrders(): Promise<Order[]> {
  const res = await fetch(`${BASE_URL}/api/orders`, {
    // No-store so the admin always sees the latest state, not a cached snapshot
    cache: 'no-store',
    headers: {
      ...adminAuthHeaders(),
    },
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch orders (${res.status} ${res.statusText}). Is the server running?`
    );
  }

  const json = await res.json();
  return json.data as Order[];
}

/**
 * Updates the status of a single order.
 * Called by StatusSelect after the admin picks a new status value.
 * Requires a valid admin JWT.
 */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<Order> {
  const res = await fetch(`${BASE_URL}/api/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...adminAuthHeaders(),
    },
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message ?? `Failed to update status (${res.status})`
    );
  }

  const json = await res.json();
  return json.data as Order;
}

export interface AdminProductPayload {
  name: string;
  brand: string;
  category: string;
  weight?: string;
  price: number;
  inStock?: boolean;
  imageUrl?: string;
  aliases?: string[];
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      ...adminAuthHeaders(),
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody?.message ?? `Request failed (${res.status} ${res.statusText})`
    );
  }

  const json = await res.json();
  return json.data as T;
}

export async function fetchAdminStats(): Promise<AdminStats> {
  return adminFetch<AdminStats>('/api/admin/stats');
}

export async function fetchAdminRetailers(): Promise<AdminRetailer[]> {
  return adminFetch<AdminRetailer[]>('/api/admin/retailers');
}

export async function fetchAdminProducts(): Promise<Product[]> {
  return adminFetch<Product[]>('/api/admin/products');
}

export async function createAdminProduct(
  payload: AdminProductPayload
): Promise<Product> {
  return adminFetch<Product>('/api/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProduct(
  id: string,
  payload: AdminProductPayload
): Promise<Product> {
  return adminFetch<Product>(`/api/admin/products/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function archiveAdminProduct(id: string): Promise<Product> {
  return adminFetch<Product>(`/api/admin/products/${id}/archive`, {
    method: 'PATCH',
  });
}

export async function restoreAdminProduct(id: string): Promise<Product> {
  return adminFetch<Product>(`/api/admin/products/${id}/restore`, {
    method: 'PATCH',
  });
}
