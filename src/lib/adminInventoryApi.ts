import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type { ProductListMeta } from "@/types/product";

export interface StockVariant {
  id: string;
  sku: string | null;
  size: string | null;
  color: string | null;
  stock: number;
}

export interface StockRow {
  productId: string;
  name: string;
  sku: string;
  image: string;
  status: string;
  stores: CategoryStore[];
  stock: number;
  variants: StockVariant[];
  low: boolean;
  out: boolean;
}

export type InventoryReason =
  | "ORDER"
  | "ORDER_CANCEL"
  | "ADMIN_ADJUST"
  | "REFUND_RESTOCK"
  | "IMPORT";

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  variantId: string | null;
  delta: number;
  balanceAfter: number;
  reason: InventoryReason;
  store: CategoryStore | null;
  orderId: string | null;
  orderNumber: string | null;
  adminName: string | null;
  note: string | null;
  createdAt: string;
}

export interface StockMismatch {
  productId: string;
  name: string;
  sku: string;
  stores: CategoryStore[];
  productStock: number;
  variantTotal: number;
  variantCount: number;
}

async function request<T>(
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

function qs(params: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

export async function listStock(query: {
  store?: CategoryStore;
  search?: string;
  level?: "all" | "low" | "out";
  threshold?: number;
  page?: number;
  limit?: number;
}): Promise<{ data: StockRow[]; meta: ProductListMeta & { threshold?: number } }> {
  const res = await request<StockRow[]>(`/api/admin/inventory${qs(query)}`);
  return {
    data: res.data ?? [],
    meta: (res.meta as unknown as ProductListMeta) ?? { page: 1, limit: 25, total: 0, totalPages: 1 },
  };
}

export async function adjustStock(body: {
  productId: string;
  variantId?: string | null;
  delta: number;
  note: string;
}): Promise<{ productId: string; variantId: string | null; stock: number; productStock: number }> {
  const res = await request<{
    productId: string;
    variantId: string | null;
    stock: number;
    productStock: number;
  }>("/api/admin/inventory/adjust", { method: "POST", body: JSON.stringify(body) });
  return res.data;
}

export async function listMovements(query: {
  store?: CategoryStore;
  productId?: string;
  reason?: InventoryReason;
  page?: number;
  limit?: number;
}): Promise<{ data: InventoryMovement[]; meta: ProductListMeta }> {
  const res = await request<InventoryMovement[]>(`/api/admin/inventory/movements${qs(query)}`);
  return {
    data: res.data ?? [],
    meta: (res.meta as unknown as ProductListMeta) ?? { page: 1, limit: 50, total: 0, totalPages: 1 },
  };
}

export async function listStockMismatches(store?: CategoryStore): Promise<StockMismatch[]> {
  const res = await request<StockMismatch[]>(`/api/admin/inventory/reconcile${qs({ store })}`);
  return res.data ?? [];
}

export async function reconcileProduct(
  productId: string
): Promise<{ productId: string; before: number; after: number }> {
  const res = await request<{ productId: string; before: number; after: number }>(
    `/api/admin/inventory/reconcile/${encodeURIComponent(productId)}`,
    { method: "POST" }
  );
  return res.data;
}
