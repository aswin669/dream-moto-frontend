import { API_BASE_URL, getAdminToken } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type {
  LowStockResult,
  Product,
  ProductListQuery,
  ProductListResult,
  ProductPayload,
  ProductStatus,
} from "@/types/product";

async function productRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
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
    | ({ status: string; data?: T; meta?: Record<string, unknown> } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return { data: json.data as T, meta: json.meta };
}

export async function listProducts(
  query?: ProductListQuery
): Promise<ProductListResult> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.categoryId) params.set("categoryId", query.categoryId);
  if (query?.status) params.set("status", query.status);
  if (typeof query?.isFeatured === "boolean") {
    params.set("isFeatured", String(query.isFeatured));
  }
  if (typeof query?.lowStock === "boolean") {
    params.set("lowStock", String(query.lowStock));
  }
  if (query?.lowStockThreshold !== undefined) {
    params.set("lowStockThreshold", String(query.lowStockThreshold));
  }
  if (query?.search?.trim()) params.set("search", query.search.trim());
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  const res = await productRequest<Product[]>(
    `/api/admin/products${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );

  const meta = (res.meta as unknown as ProductListResult["meta"]) || {
    page: query?.page || 1,
    limit: query?.limit || 20,
    total: Array.isArray(res.data) ? res.data.length : 0,
    totalPages: 1,
  };

  return { data: Array.isArray(res.data) ? res.data : [], meta };
}

export async function getProductById(id: string): Promise<Product> {
  const res = await productRequest<Product>(
    `/api/admin/products/${encodeURIComponent(id)}`,
    { method: "GET" }
  );
  return res.data;
}

export async function createProduct(payload: ProductPayload): Promise<Product> {
  const res = await productRequest<Product>("/api/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateProduct(
  id: string,
  payload: Partial<ProductPayload>,
  method: "PATCH" | "PUT" = "PATCH"
): Promise<Product> {
  const res = await productRequest<Product>(
    `/api/admin/products/${encodeURIComponent(id)}`,
    {
      method,
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function updateProductStatus(
  id: string,
  patch: { status?: ProductStatus; isFeatured?: boolean }
): Promise<Product> {
  const res = await productRequest<Product>(
    `/api/admin/products/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return res.data;
}

export async function updateProductStock(
  id: string,
  patch: { variantId?: string; stock: number }
): Promise<Product> {
  const res = await productRequest<Product>(
    `/api/admin/products/${encodeURIComponent(id)}/stock`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return res.data;
}

export async function deleteProduct(
  id: string
): Promise<{ id: string; deleted: boolean }> {
  const res = await productRequest<{ id: string; deleted: boolean }>(
    `/api/admin/products/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  return res.data;
}

export async function listLowStockInventory(query?: {
  store?: CategoryStore;
  limit?: number;
  threshold?: number;
}): Promise<LowStockResult> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.threshold !== undefined) {
    params.set("threshold", String(query.threshold));
  }

  const qs = params.toString();
  const res = await productRequest<LowStockResult["data"]>(
    `/api/admin/inventory/low-stock${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );

  const meta = (res.meta as unknown as LowStockResult["meta"]) || {
    threshold: query?.threshold ?? 5,
    count: Array.isArray(res.data) ? res.data.length : 0,
  };

  return { data: Array.isArray(res.data) ? res.data : [], meta };
}
