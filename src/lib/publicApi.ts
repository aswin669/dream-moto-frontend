import { API_BASE_URL } from "@/lib/adminAuth";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { Category, CategoryStore } from "@/types/category";
import type { Product, ProductListMeta } from "@/types/product";

export interface PublicProductQuery {
  store?: CategoryStore;
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  isFeatured?: boolean;
  isBestseller?: boolean;
  sort?: "price_asc" | "price_desc" | "rating" | "newest";
  page?: number;
  limit?: number;
}

export interface StockCheckRequestItem {
  productId: string;
  size?: string;
  color?: string;
  qty: number;
}

export interface StockCheckResultItem {
  productId: string;
  size?: string;
  color?: string;
  requestedQty: number;
  availableStock: number;
  available: boolean;
  reason?: string;
}

export interface StockCheckResponse {
  allAvailable: boolean;
  items: StockCheckResultItem[];
}

async function publicRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const json = (await res.json().catch(() => null)) as
    | ({ status: "success"; data: T; meta?: Record<string, unknown> } & ApiErrorPayload)
    | null;

  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return { data: json.data, meta: json.meta };
}

const CACHE_PREFIX = "dz_api:";
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Shows the last loaded copy at once, then the fresh one if it differs.
 * `onData` therefore runs once or twice. Rejects only when there is nothing
 * to show. For public catalogue data only, never cart or account data.
 */
export async function loadWithCache<T>(
  key: string,
  load: () => Promise<T>,
  onData: (data: T) => void
): Promise<void> {
  let cached: string | null = null;
  try {
    const entry = JSON.parse(localStorage.getItem(CACHE_PREFIX + key) || "null");
    if (entry && Date.now() - entry.at < CACHE_MAX_AGE_MS) {
      cached = JSON.stringify(entry.data);
      onData(entry.data as T);
    }
  } catch {
    // no usable copy
  }

  let fresh: T;
  try {
    fresh = await load();
  } catch (err) {
    if (cached !== null) return;
    throw err;
  }
  if (JSON.stringify(fresh) !== cached) onData(fresh);
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data: fresh }));
  } catch {
    // storage full or blocked
  }
}

export async function getPublicCategories(
  store?: CategoryStore
): Promise<Category[]> {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  const res = await publicRequest<Category[]>(
    `/api/categories${qs ? `?${qs}` : ""}`
  );
  return Array.isArray(res.data) ? res.data : [];
}

export async function getPublicCategoryBySlug(
  slug: string,
  store?: CategoryStore
): Promise<Category> {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  const res = await publicRequest<Category>(
    `/api/categories/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`
  );
  return res.data;
}

export async function getPublicProducts(
  query?: PublicProductQuery,
  /** Extra fetch options, e.g. `{ next: { revalidate } }` for server rendering. */
  init?: RequestInit
): Promise<{ data: Product[]; meta: ProductListMeta }> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.category) params.set("category", query.category);
  if (query?.search?.trim()) params.set("search", query.search.trim());
  if (query?.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query?.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (typeof query?.isFeatured === "boolean") {
    params.set("isFeatured", String(query.isFeatured));
  }
  if (typeof query?.isBestseller === "boolean") {
    params.set("isBestseller", String(query.isBestseller));
  }
  if (query?.sort) params.set("sort", query.sort);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  const res = await publicRequest<Product[]>(
    `/api/products${qs ? `?${qs}` : ""}`,
    init
  );

  const meta = (res.meta as unknown as ProductListMeta) || {
    page: query?.page || 1,
    limit: query?.limit || 20,
    total: Array.isArray(res.data) ? res.data.length : 0,
    totalPages: 1,
  };

  return { data: Array.isArray(res.data) ? res.data : [], meta };
}

export async function getPublicBestsellers(query?: {
  store?: CategoryStore;
  limit?: number;
}): Promise<Product[]> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  const qs = params.toString();
  const res = await publicRequest<Product[]>(
    `/api/products/bestsellers${qs ? `?${qs}` : ""}`
  );
  return Array.isArray(res.data) ? res.data : [];
}

export interface HomeBanner {
  id: string;
  title: string;
  subtitle?: string | null;
  ctaText?: string | null;
  ctaUrl?: string | null;
  desktopImage: string;
  mobileImage?: string | null;
}

export interface HomeCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  image: string | null;
  productCount: number;
}

/** A running flash sale, or the limited-time deals together. */
export interface HomeSale {
  id: string;
  name: string;
  /** Null for deals: each has its own price. */
  discountPercent: number | null;
  endsAt: string;
  products: Array<Product & { saleEndsAt?: string }>;
}

/** Everything a storefront's home page shows (GET /api/home). */
export interface StorefrontHome {
  store: CategoryStore;
  banners: HomeBanner[];
  categories: HomeCategory[];
  /** Missing in copies saved before sales were added. */
  sales?: HomeSale[];
  /** Priced below their old price, biggest saving first. */
  deals: Product[];
  topPicks: Product[];
  bestsellers: Product[];
  newArrivals: Product[];
  /** "Under ₹max" tiles; only bands that have products. */
  priceBands: Array<{ max: number; productCount: number }>;
  categoryRows: Array<{
    category: { id: string; name: string; slug: string };
    products: Product[];
  }>;
}

export async function getStorefrontHome(store: CategoryStore): Promise<StorefrontHome> {
  const res = await publicRequest<StorefrontHome>(
    `/api/home?store=${encodeURIComponent(store)}`
  );
  return res.data;
}

export async function getPublicProduct(
  idOrSlug: string,
  store?: CategoryStore,
  /** Extra fetch options, e.g. `{ next: { revalidate } }` for server rendering. */
  init?: RequestInit
): Promise<Product> {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  const res = await publicRequest<Product>(
    `/api/products/${encodeURIComponent(idOrSlug)}${qs ? `?${qs}` : ""}`,
    init
  );
  return res.data;
}

export async function checkPublicStock(
  items: StockCheckRequestItem[]
): Promise<StockCheckResponse> {
  const res = await publicRequest<StockCheckResponse>(
    "/api/products/check-stock",
    {
      method: "POST",
      body: JSON.stringify(items),
    }
  );
  return res.data;
}
