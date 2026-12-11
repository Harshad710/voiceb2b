import { Product } from './types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_URL is not set. Add it to client/.env.local'
  );
}

/**
 * Returns the stored retailer JWT or null if not logged in.
 * Only available in the browser (localStorage is not available on the server).
 */
export function getRetailerToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('retailer_token');
}

export interface RetailerData {
  _id: string;
  name: string;
  phone: string;
  role?: string;
  address?: string;
}

/**
 * Returns the stored retailer identity data or null if not logged in.
 */
export function getRetailerData(): RetailerData | null {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem('retailer_data');
  if (!data) return null;
  try {
    return JSON.parse(data) as RetailerData;
  } catch {
    return null;
  }
}

/**
 * Logs out the retailer by clearing local storage and optionally redirecting.
 */
export function logoutRetailer(redirectFn?: () => void) {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('retailer_token');
    localStorage.removeItem('retailer_data');
  }
  if (redirectFn) {
    redirectFn();
  }
}

/**
 * Builds the Authorization header for retailer API calls.
 * Returns an empty object if no token is present so the spread still works.
 */
export function retailerAuthHeaders(): Record<string, string> {
  const token = getRetailerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Fetches all products (public).
 */
export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(`${BASE_URL}/api/products`, {
    cache: 'no-store', // ensures fresh product list
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch products (${res.status} ${res.statusText}). Is the server running?`
    );
  }

  const json = await res.json();
  return json.data as Product[];
}

/**
 * Submits a new order on behalf of the authenticated retailer.
 *
 * Security contract (mirrors Phase 3a backend):
 *  - Sends ONLY { items: [{ productId, quantity }] }.
 *  - Never sends price, priceAtPurchase, or retailerId — the server
 *    derives all of that from the JWT and live product data.
 *
 * Throws a typed error with a `code` field for distinct failure modes:
 *  'AUTH'    → 401: token missing/expired; caller should redirect to /shop/login
 *  'FORBID'  → 403
 *  'BAD_REQ' → 400 (e.g. a product went out of stock between add and checkout)
 *  'NETWORK' → fetch threw (no connection)
 *  'SERVER'  → 5xx
 */
export class OrderError extends Error {
  code: 'AUTH' | 'FORBID' | 'BAD_REQ' | 'NETWORK' | 'SERVER';
  constructor(message: string, code: OrderError['code']) {
    super(message);
    this.name = 'OrderError';
    this.code = code;
  }
}

export async function createOrder(
  items: { productId: string; quantity: number }[]
): Promise<import('./types').Order> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...retailerAuthHeaders(),
      },
      body: JSON.stringify({ items }),
    });
  } catch {
    throw new OrderError('Network error — check your connection.', 'NETWORK');
  }

  if (res.status === 401) {
    throw new OrderError('Session expired. Please log in again.', 'AUTH');
  }
  if (res.status === 403) {
    throw new OrderError("You don't have permission to place orders.", 'FORBID');
  }
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    throw new OrderError(
      body?.message ?? 'Invalid order — one or more items may be unavailable.',
      'BAD_REQ'
    );
  }
  if (!res.ok) {
    throw new OrderError('Server error — please try again in a moment.', 'SERVER');
  }

  const json = await res.json();
  return json.data as import('./types').Order;
}

/**
 * Expected shape of the search endpoint response.
 */
export interface SearchResponse {
  success: boolean;
  count: number;
  matchType: 'exact' | 'fuzzy' | 'none';
  data: Product[];
}

/**
 * Searches products by query.
 * Accepts an optional AbortSignal to cancel in-flight requests (preventing race conditions).
 */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<SearchResponse> {
  const res = await fetch(`${BASE_URL}/api/products/search?q=${encodeURIComponent(query)}`, {
    cache: 'no-store',
    signal,
  });

  if (!res.ok) {
    throw new Error(`Search failed (${res.status} ${res.statusText})`);
  }

  const json = await res.json();
  return json as SearchResponse;
}

export class VoiceError extends Error {
  code: 'AUTH' | 'LIMIT' | 'UNAVAILABLE' | 'BAD_AUDIO' | 'NETWORK';
  constructor(message: string, code: VoiceError['code']) {
    super(message);
    this.name = 'VoiceError';
    this.code = code;
  }
}

export async function transcribeAudio(
  blob: Blob,
  signal?: AbortSignal
): Promise<{ text: string; lowConfidence: boolean }> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/voice/transcribe`, {
      method: 'POST',
      headers: {
        ...retailerAuthHeaders(),
        'Content-Type': blob.type || 'audio/webm',
      },
      body: blob,
      cache: 'no-store',
      signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new VoiceError('Could not reach the server.', 'NETWORK');
  }

  if (res.status === 401) {
    throw new VoiceError('Your session expired.', 'AUTH');
  }
  if (res.status === 429) {
    let msg = 'Voice limit reached. Please type your search.';
    try {
      const errJson = await res.json();
      if (errJson && typeof errJson.message === 'string' && errJson.message.trim()) {
        msg = errJson.message.trim();
      }
    } catch {
      // fallback message
    }
    throw new VoiceError(msg, 'LIMIT');
  }
  if (res.status === 503) {
    throw new VoiceError('Voice search is unavailable.', 'UNAVAILABLE');
  }
  if (res.status === 400 || res.status === 413) {
    throw new VoiceError('Invalid audio recording.', 'BAD_AUDIO');
  }
  if (!res.ok) {
    throw new VoiceError('Voice search is unavailable.', 'UNAVAILABLE');
  }

  const json = await res.json();
  return {
    text: (json.text || '').trim(),
    lowConfidence: Boolean(json.lowConfidence),
  };
}

export interface RegisterPayload {
  name: string;
  phone: string;
  password: string;
  address: string;
}

export interface RegisterResponse {
  token: string;
  data: {
    _id: string;
    name: string;
    phone: string;
    role: string;
    address?: string;
  };
}

export async function registerRetailer(
  payload: RegisterPayload
): Promise<RegisterResponse> {
  const body: RegisterPayload = {
    name: payload.name,
    phone: payload.phone,
    password: payload.password,
    address: payload.address,
  };

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Please try again.');
  }

  const json = await res.json().catch(() => ({}));

  if (res.status === 409) {
    throw new Error('This phone number is already registered. Please log in.');
  }
  if (!res.ok) {
    throw new Error(json?.message || 'Registration failed. Please try again.');
  }

  return {
    token: json.token,
    data: json.data,
  };
}

export class ProfileError extends Error {
  code: 'AUTH' | 'BAD_REQ' | 'NETWORK' | 'SERVER';
  constructor(message: string, code: ProfileError['code']) {
    super(message);
    this.name = 'ProfileError';
    this.code = code;
  }
}

export async function updateRetailerProfile(payload: {
  name?: string;
  address?: string;
}): Promise<RetailerData> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PATCH',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...retailerAuthHeaders(),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ProfileError('Could not reach the server. Please try again.', 'NETWORK');
  }

  const json = await res.json().catch(() => ({}));

  if (res.status === 401) {
    throw new ProfileError('Session expired. Please log in again.', 'AUTH');
  }
  if (res.status === 400 || res.status === 403) {
    throw new ProfileError(json?.message || 'Invalid profile update.', 'BAD_REQ');
  }
  if (!res.ok) {
    throw new ProfileError(json?.message || 'Failed to update profile.', 'SERVER');
  }

  return json.data as RetailerData;
}
