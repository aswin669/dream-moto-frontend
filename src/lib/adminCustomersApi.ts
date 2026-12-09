import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type { ProductListMeta } from "@/types/product";

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  store?: CategoryStore;
  status: string;
  tag?: string;
  notes?: string;
  ordersCount?: number;
  totalSpent?: number;
  createdAt?: string;
}

async function customerAdminRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const res = await adminFetch(path, init);

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T; meta?: Record<string, unknown> } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return { data: json.data as T, meta: json.meta };
}

export async function listAdminCustomers(query?: {
  store?: CategoryStore;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: AdminCustomer[]; meta: ProductListMeta }> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.status) params.set("status", query.status);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  const res = await customerAdminRequest<AdminCustomer[]>(
    `/api/admin/customers${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );

  const meta = (res.meta as unknown as ProductListMeta) || {
    page: query?.page || 1,
    limit: query?.limit || 20,
    total: Array.isArray(res.data) ? res.data.length : 0,
    totalPages: 1,
  };

  return { data: Array.isArray(res.data) ? res.data : [], meta };
}

export async function getAdminCustomer(id: string): Promise<AdminCustomer> {
  const res = await customerAdminRequest<AdminCustomer>(
    `/api/admin/customers/${encodeURIComponent(id)}`,
    { method: "GET" }
  );
  return res.data;
}

export async function updateAdminCustomer(
  id: string,
  patch: { status?: string; tag?: string; notes?: string }
): Promise<AdminCustomer> {
  const res = await customerAdminRequest<AdminCustomer>(
    `/api/admin/customers/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return res.data;
}
