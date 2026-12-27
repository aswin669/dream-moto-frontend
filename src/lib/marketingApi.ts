import { adminFetch } from "@/lib/adminHttp";
import { customerFetch } from "@/lib/customerHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

export interface StoreBanner {
  id: string;
  store: CategoryStore;
  title: string;
  subtitle?: string;
  desktopImage: string;
  mobileImage?: string;
  linkUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface FlashSale {
  id: string;
  store: CategoryStore;
  name: string;
  discountPercent: number;
  productIds?: string[];
  startTime: string;
  endTime: string;
  isActive?: boolean;
}

export interface LimitedDeal {
  id: string;
  store: CategoryStore;
  productId: string;
  dealPrice: number;
  originalPrice: number;
  endTime: string;
  isActive?: boolean;
}

export interface StoreCoupon {
  id: string;
  code: string;
  /** Null: works on every storefront. */
  store: CategoryStore | null;
  /** Set for an influencer's coupon; those are managed under Influencers. */
  influencerId?: string | null;
  type: "PERCENTAGE" | "FIXED";
  value: number;
  minOrder?: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  /** Orders one customer can use it on; null = any number. */
  perCustomerLimit?: number | null;
  usedCount?: number;
  expiryDate: string;
  isActive?: boolean;
}

export interface CouponValidationResult {
  valid: boolean;
  code: string;
  type: string;
  value: number;
  discount: number;
}

async function marketingRequest<T>(
  path: string,
  init: RequestInit = {},
  requireAdmin = false
): Promise<T> {
  const res = await adminFetch(path, init, { requireAuth: requireAdmin });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return json.data as T;
}

export async function getPublicBanners(store?: CategoryStore): Promise<StoreBanner[]> {
  const qs = store ? `?store=${encodeURIComponent(store)}` : "";
  const data = await marketingRequest<StoreBanner[]>(`/api/marketing/banners${qs}`);
  return Array.isArray(data) ? data : [];
}

// Public
export async function getPublicFlashSales(store?: CategoryStore): Promise<FlashSale[]> {
  const qs = store ? `?store=${encodeURIComponent(store)}` : "";
  const data = await marketingRequest<FlashSale[]>(`/api/marketing/flash-sales${qs}`);
  return Array.isArray(data) ? data : [];
}

export async function getPublicDeals(store?: CategoryStore): Promise<LimitedDeal[]> {
  const qs = store ? `?store=${encodeURIComponent(store)}` : "";
  const data = await marketingRequest<LimitedDeal[]>(`/api/marketing/deals${qs}`);
  return Array.isArray(data) ? data : [];
}

export async function validateCoupon(payload: {
  code: string;
  store: CategoryStore;
  subtotal: number;
}): Promise<CouponValidationResult> {
  // Sent with the customer's sign-in, so a code they have used up is refused here.
  const res = await customerFetch("/api/coupons/validate", { method: "POST", body: JSON.stringify(payload) });
  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: CouponValidationResult } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") throw buildApiError(res.status, json);
  return json.data as CouponValidationResult;
}

// Admin Flash Sales
export const listAdminFlashSales = (store?: CategoryStore) =>
  marketingRequest<FlashSale[]>(
    `/api/admin/flash-sales${store ? `?store=${encodeURIComponent(store)}` : ""}`,
    { method: "GET" },
    true
  );

export const createAdminFlashSale = (payload: Omit<FlashSale, "id">) =>
  marketingRequest<FlashSale>(
    "/api/admin/flash-sales",
    { method: "POST", body: JSON.stringify(payload) },
    true
  );

export const updateAdminFlashSale = (id: string, payload: Partial<FlashSale>) =>
  marketingRequest<FlashSale>(
    `/api/admin/flash-sales/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    true
  );

export const deleteAdminFlashSale = (id: string) =>
  marketingRequest<{ id: string; deleted: boolean }>(
    `/api/admin/flash-sales/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    true
  );

// Admin Deals
export const listAdminDeals = (store?: CategoryStore) =>
  marketingRequest<LimitedDeal[]>(
    `/api/admin/deals${store ? `?store=${encodeURIComponent(store)}` : ""}`,
    { method: "GET" },
    true
  );

export const createAdminDeal = (payload: Omit<LimitedDeal, "id">) =>
  marketingRequest<LimitedDeal>(
    "/api/admin/deals",
    { method: "POST", body: JSON.stringify(payload) },
    true
  );

export const updateAdminDeal = (id: string, payload: Partial<LimitedDeal>) =>
  marketingRequest<LimitedDeal>(
    `/api/admin/deals/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    true
  );

export const deleteAdminDeal = (id: string) =>
  marketingRequest<{ id: string; deleted: boolean }>(
    `/api/admin/deals/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    true
  );

// Admin Coupons
export const listAdminCoupons = (store?: CategoryStore) =>
  marketingRequest<StoreCoupon[]>(
    `/api/admin/coupons${store ? `?store=${encodeURIComponent(store)}` : ""}`,
    { method: "GET" },
    true
  );

export const createAdminCoupon = (payload: Omit<StoreCoupon, "id">) =>
  marketingRequest<StoreCoupon>(
    "/api/admin/coupons",
    { method: "POST", body: JSON.stringify(payload) },
    true
  );

export const updateAdminCoupon = (id: string, payload: Partial<StoreCoupon>) =>
  marketingRequest<StoreCoupon>(
    `/api/admin/coupons/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    true
  );

export const deleteAdminCoupon = (id: string) =>
  marketingRequest<{ id: string; deleted: boolean }>(
    `/api/admin/coupons/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    true
  );

// Admin Banners
export const listAdminBanners = (store?: CategoryStore) =>
  marketingRequest<StoreBanner[]>(
    `/api/admin/banners${store ? `?store=${encodeURIComponent(store)}` : ""}`,
    { method: "GET" },
    true
  );

export const createAdminBanner = (payload: Omit<StoreBanner, "id">) =>
  marketingRequest<StoreBanner>(
    "/api/admin/banners",
    { method: "POST", body: JSON.stringify(payload) },
    true
  );

export const updateAdminBanner = (id: string, payload: Partial<StoreBanner>) =>
  marketingRequest<StoreBanner>(
    `/api/admin/banners/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    true
  );

export const deleteAdminBanner = (id: string) =>
  marketingRequest<{ id: string; deleted: boolean }>(
    `/api/admin/banners/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    true
  );
