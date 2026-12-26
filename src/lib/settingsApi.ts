import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

export interface PackageSize {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

/** `manual`: the store's own delivery price. `courier`: Shiprocket's price per parcel. */
export type DeliveryPriceMode = "manual" | "courier";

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
    priceMode?: DeliveryPriceMode;
    defaultPackage?: PackageSize;
  } | null;
  socialLinks?: {
    instagram?: string;
    youtube?: string;
    facebook?: string;
    [key: string]: string | undefined;
  };
}

/**
 * The delivery pricing in use. Same rule as the API: settings saved before the
 * choice existed use the fee when there is one, else Shiprocket's price.
 */
export function deliveryPriceMode(s: StoreSettings): DeliveryPriceMode {
  return s.shippingConfig?.priceMode ?? (s.standardShippingFee > 0 ? "manual" : "courier");
}

export interface CourierPricePreview {
  /** False when Shiprocket isn't set up on the API. */
  enabled: boolean;
  weightGrams: number;
  price: { rate: number; courierName: string | null; etaDays: number | null } | null;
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

/** Shiprocket's current price to a pincode, whichever delivery pricing the store uses. */
export const getCourierPrice = (
  store: CategoryStore,
  q: { pincode: string; paymentMethod: "COD" | "ONLINE"; weightGrams?: number }
) => {
  const params = new URLSearchParams({ pincode: q.pincode, paymentMethod: q.paymentMethod });
  if (q.weightGrams) params.set("weightGrams", String(q.weightGrams));
  return settingsRequest<CourierPricePreview>(
    `/api/admin/settings/${encodeURIComponent(store)}/courier-price?${params}`,
    { method: "GET" },
    true
  );
};
