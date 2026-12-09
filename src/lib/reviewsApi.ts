import { API_BASE_URL, getAdminToken } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";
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
  const headers = new Headers(init.headers);
  if (authMode === "admin") {
    const token = getAdminToken();
    if (!token) throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
    headers.set("Authorization", `Bearer ${token}`);
  } else if (authMode === "customer-optional") {
    const token = getCustomerToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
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

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  const data = await reviewRequest<ProductReview[]>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    { method: "GET" }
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
  payload: { rating: number; title?: string; comment: string }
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
