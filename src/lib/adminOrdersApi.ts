import { adminFetch } from "@/lib/adminHttp";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type { Order } from "@/types/order";
import type { ProductListMeta } from "@/types/product";

async function adminOrderRequest<T>(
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

export async function listAdminOrders(query?: {
  store?: CategoryStore;
  orderStatus?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: Order[]; meta: ProductListMeta }> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.orderStatus) params.set("orderStatus", query.orderStatus);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  const res = await adminOrderRequest<Order[]>(
    `/api/admin/orders${qs ? `?${qs}` : ""}`,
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

export interface TrackingStageInput {
  name: string;
  time: string;
  done: boolean;
  desc: string;
}

export async function getAdminOrderById(id: string): Promise<Order> {
  const res = await adminOrderRequest<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    { method: "GET" }
  );
  return res.data;
}

export async function updateAdminOrderStatus(
  id: string,
  patch: {
    orderStatus?: string;
    paymentStatus?: string;
    courier?: string;
    awb?: string;
    currentStage?: number;
    trackingStages?: TrackingStageInput[];
  }
): Promise<Order> {
  const res = await adminOrderRequest<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return res.data;
}

export async function exportAdminOrdersCsv(store?: CategoryStore): Promise<Blob> {
  const qs = store ? `?store=${encodeURIComponent(store)}` : "";
  const res = await adminFetch(`/api/admin/orders/export${qs}`, {
    method: "GET",
  });
  if (!res.ok) {
    throw new ApiError(`Export failed (${res.status})`, res.status, "API_ERROR");
  }
  return res.blob();
}
