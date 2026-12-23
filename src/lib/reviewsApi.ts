import { API_BASE_URL } from "@/lib/adminAuth";
import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { customerFetch } from "@/lib/customerHttp";
import type { CategoryStore } from "@/types/category";

export interface ProductReview {
  id: string;
  productId: string;
  rating: number;
  title?: string;
  comment: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | string;
  isFeatured?: boolean;
  authorName?: string;
  customerName?: string;
  user?: { id?: string; name?: string; email?: string };
  customer?: { id?: string; name?: string; email?: string };
  product?: { id?: string; name?: string; store?: CategoryStore };
  createdAt?: string;
}

async function reviewRequest<T>(
  path: string,
  init: RequestInit = {},
  authMode: "none" | "customer-optional" | "admin" = "none"
): Promise<T> {
  let res: Response;
  if (authMode === "admin") {
    res = await adminFetch(path, init);
  } else if (authMode === "customer-optional") {
    res = await customerFetch(path, init);
  } else {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  }

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return json.data as T;
}

export async function getProductReviews(
  productId: string,
  /** Extra fetch options, e.g. `{ next: { revalidate } }` for server rendering. */
  init?: RequestInit
): Promise<ProductReview[]> {
  const data = await reviewRequest<ProductReview[]>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    { ...init, method: "GET" }
  );
  return Array.isArray(data) ? data : [];
}

export async function getFeaturedReviews(query?: {
  store?: CategoryStore;
  limit?: number;
}): Promise<ProductReview[]> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  const qs = params.toString();
  const data = await reviewRequest<ProductReview[]>(
    `/api/reviews/featured${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
  return Array.isArray(data) ? data : [];
}

export async function submitProductReview(
  productId: string,
  /** `authorName` is used for guests; signed-in customers post under their account name. */
  payload: { rating: number; title?: string; comment: string; authorName?: string }
): Promise<ProductReview> {
  return reviewRequest<ProductReview>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "customer-optional"
  );
}

export async function listAdminReviews(query?: {
  store?: CategoryStore;
  status?: string;
}): Promise<ProductReview[]> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.status) params.set("status", query.status);
  const qs = params.toString();
  const data = await reviewRequest<ProductReview[]>(
    `/api/admin/reviews${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    "admin"
  );
  return Array.isArray(data) ? data : [];
}

export async function moderateAdminReview(
  id: string,
  patch: { status?: string; isFeatured?: boolean }
): Promise<ProductReview> {
  return reviewRequest<ProductReview>(
    `/api/admin/reviews/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
    "admin"
  );
}

export async function deleteAdminReview(
  id: string
): Promise<{ id: string; deleted: boolean }> {
  return reviewRequest<{ id: string; deleted: boolean }>(
    `/api/admin/reviews/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "admin"
  );
}
