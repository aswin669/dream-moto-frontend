import { API_BASE_URL } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";
import type { CategoryStore } from "@/types/category";
import type { Product } from "@/types/product";

export interface WishlistEntry {
  id?: string;
  productId?: string;
  product?: Product;
}

export type WishlistResponseData =
  | WishlistEntry[]
  | { items?: WishlistEntry[]; productIds?: string[] }
  | { wishlisted?: boolean; productId?: string };

async function wishlistRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getCustomerToken();
  if (!token) {
    throw new ApiError("Customer sign in required.", 401, "UNAUTHORIZED");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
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

export function extractWishlistProductIds(data: unknown): string[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const obj = item as WishlistEntry & { id?: string };
          return obj.productId || obj.product?.id || obj.id || "";
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof data === "object") {
    const obj = data as { items?: unknown[]; productIds?: string[] };
    if (Array.isArray(obj.productIds)) return obj.productIds.filter(Boolean);
    if (Array.isArray(obj.items)) return extractWishlistProductIds(obj.items);
  }
  return [];
}

export async function getWishlist(
  store?: CategoryStore
): Promise<WishlistResponseData> {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  return wishlistRequest<WishlistResponseData>(
    `/api/wishlist${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

export async function toggleWishlistItem(
  productId: string
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>("/api/wishlist/toggle", {
    method: "POST",
    body: JSON.stringify({ productId }),
  });
}

export async function syncWishlist(
  productIds: string[]
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>("/api/wishlist/sync", {
    method: "POST",
    body: JSON.stringify({ productIds }),
  });
}

export async function removeWishlistItem(
  productId: string
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>(
    `/api/wishlist/${encodeURIComponent(productId)}`,
    { method: "DELETE" }
  );
}
