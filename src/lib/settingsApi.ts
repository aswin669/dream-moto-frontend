import { API_BASE_URL, getAdminToken } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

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
  const headers = new Headers(init.headers);
  if (requireAdmin) {
    const token = getAdminToken();
    if (!token) {
      throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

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
