import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";
import { customerFetch } from "@/lib/customerHttp";
import type { CategoryStore } from "@/types/category";
import type { Product } from "@/types/product";

/** This client serves the D-Zone storefront; every store has its own wishlist. */
const STORE: CategoryStore = "d-zone";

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

  const res = await customerFetch(path, init);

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

export async function getWishlist(): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>(
    `/api/wishlist?store=${STORE}`,
    { method: "GET" }
  );
}

export async function toggleWishlistItem(
  productId: string
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>("/api/wishlist/toggle", {
    method: "POST",
    body: JSON.stringify({ productId, store: STORE }),
  });
}

export async function syncWishlist(
  productIds: string[]
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>("/api/wishlist/sync", {
    method: "POST",
    body: JSON.stringify({ productIds, store: STORE }),
  });
}

export async function removeWishlistItem(
  productId: string
): Promise<WishlistResponseData> {
  return wishlistRequest<WishlistResponseData>(
    `/api/wishlist/${encodeURIComponent(productId)}?store=${STORE}`,
    { method: "DELETE" }
  );
}
