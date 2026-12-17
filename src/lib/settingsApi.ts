import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

export interface PackageSize {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface StoreSettings {
  store: CategoryStore;
  storeName: string;
  tagline?: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  taxPercentage: number;
  gstin?: string;
  gateways?: {
    razorpay?: boolean;
    upi?: boolean;
    cod?: boolean;
    [key: string]: boolean | undefined;
  };
  /** Courier booking defaults (Shiprocket). */
  shippingConfig?: {
    defaultPackage?: PackageSize;
  } | null;
  socialLinks?: {
    instagram?: string;
    youtube?: string;
    facebook?: string;
    [key: string]: string | undefined;
  };
}

async function settingsRequest<T>(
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

export const getPublicSettings = (store: CategoryStore) =>
  settingsRequest<StoreSettings>(
    `/api/settings?store=${encodeURIComponent(store)}`,
    { method: "GET" }
  );

export const getAdminSettings = (store: CategoryStore) =>
  settingsRequest<StoreSettings>(
    `/api/admin/settings?store=${encodeURIComponent(store)}`,
    { method: "GET" },
    true
  );

export const updateAdminSettings = (
  store: CategoryStore,
  payload: Partial<StoreSettings>
) =>
  settingsRequest<StoreSettings>(
    `/api/admin/settings/${encodeURIComponent(store)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    true
  );
