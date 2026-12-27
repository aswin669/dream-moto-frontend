import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type {
  AdminOrderDetail,
  BulkShipResult,
  CourierOption,
  Order,
  OrderRefund,
  PackageSize,
  ShipmentView,
} from "@/types/order";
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

/** For endpoints that return a file: errors still come back as JSON. */
async function adminFileRequest(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await adminFetch(path, { method: "GET" });
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiErrorPayload | null;
    throw buildApiError(res.status, json);
  }
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  return { blob: await res.blob(), filename: match ? match[1] : null };
}

export async function listAdminOrders(query?: {
  store?: CategoryStore;
  orderStatus?: string;
  paymentStatus?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: Order[]; meta: ProductListMeta }> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.orderStatus) params.set("orderStatus", query.orderStatus);
  if (query?.paymentStatus) params.set("paymentStatus", query.paymentStatus);
  if (query?.search) params.set("search", query.search);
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

export async function getAdminOrderById(id: string): Promise<AdminOrderDetail> {
  const res = await adminOrderRequest<AdminOrderDetail>(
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
    cancelReason?: string;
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

export interface OrderExportFilter {
  store?: CategoryStore;
  orderStatus?: string;
  paymentStatus?: string;
  /** YYYY-MM-DD, inclusive. */
  from?: string;
  to?: string;
}

export async function exportAdminOrdersCsv(
  filter: OrderExportFilter = {}
): Promise<{ blob: Blob; filename: string | null }> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return adminFileRequest(`/api/admin/orders/export${qs ? `?${qs}` : ""}`);
}

export async function downloadOrderInvoice(
  orderId: string
): Promise<{ blob: Blob; filename: string | null }> {
  return adminFileRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/invoice`);
}

export async function createOrderRefund(
  orderId: string,
  body: {
    amount: number;
    reason: string;
    restockItems?: Array<{ orderItemId: string; qty: number }>;
    note?: string;
  }
): Promise<OrderRefund> {
  const res = await adminOrderRequest<OrderRefund>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refunds`,
    { method: "POST", body: JSON.stringify(body) }
  );
  return res.data;
}

export async function processOrderRefund(
  orderId: string,
  refundId: string,
  body: { method?: "GATEWAY" | "MANUAL"; reference?: string; note?: string } = {}
): Promise<OrderRefund> {
  const res = await adminOrderRequest<OrderRefund>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refunds/${encodeURIComponent(refundId)}/process`,
    { method: "POST", body: JSON.stringify(body) }
  );
  return res.data;
}

export async function rejectOrderRefund(
  orderId: string,
  refundId: string,
  note?: string
): Promise<OrderRefund> {
  const res = await adminOrderRequest<OrderRefund>(
    `/api/admin/orders/${encodeURIComponent(orderId)}/refunds/${encodeURIComponent(refundId)}/reject`,
    { method: "POST", body: JSON.stringify(note ? { note } : {}) }
  );
  return res.data;
}

// --- Shipping (Shiprocket) ---------------------------------------------------

const shipPath = (orderId: string, rest = "") =>
  `/api/admin/orders/${encodeURIComponent(orderId)}/shipment${rest}`;

export async function getShippingStatus(): Promise<{ enabled: boolean; pickupPincode: string | null }> {
  return (await adminOrderRequest<{ enabled: boolean; pickupPincode: string | null }>("/api/admin/orders/shipping/status")).data;
}

export async function getOrderShipment(orderId: string): Promise<ShipmentView> {
  return (await adminOrderRequest<ShipmentView>(shipPath(orderId))).data;
}

/** Books the order with Shiprocket (no courier yet) and lists couriers for it. */
export async function createOrderShipment(
  orderId: string,
  pkg?: PackageSize
): Promise<{ view: ShipmentView; couriers: CourierOption[] }> {
  return (
    await adminOrderRequest<{ view: ShipmentView; couriers: CourierOption[] }>(shipPath(orderId), {
      method: "POST",
      body: JSON.stringify(pkg ? { package: pkg } : {}),
    })
  ).data;
}

export async function listShipmentCouriers(orderId: string): Promise<CourierOption[]> {
  return (await adminOrderRequest<CourierOption[]>(shipPath(orderId, "/couriers"))).data;
}

/** Assigns the courier (null = Shiprocket's recommendation), requests pickup and the label. */
export async function assignShipmentCourier(
  orderId: string,
  courierId: number | null
): Promise<ShipmentView & { warnings: string[] }> {
  return (
    await adminOrderRequest<ShipmentView & { warnings: string[] }>(shipPath(orderId, "/assign"), {
      method: "POST",
      body: JSON.stringify(courierId ? { courierId } : {}),
    })
  ).data;
}

export async function cancelOrderShipment(orderId: string): Promise<ShipmentView> {
  return (await adminOrderRequest<ShipmentView>(shipPath(orderId, "/cancel"), { method: "POST", body: "{}" })).data;
}

export async function refreshOrderShipment(orderId: string): Promise<ShipmentView> {
  return (await adminOrderRequest<ShipmentView>(shipPath(orderId, "/refresh"), { method: "POST", body: "{}" })).data;
}

export async function getShipmentDocument(
  orderId: string,
  kind: "label" | "manifest" | "invoice"
): Promise<string> {
  return (
    await adminOrderRequest<{ url: string }>(shipPath(orderId, `/documents/${kind}`), { method: "POST", body: "{}" })
  ).data.url;
}

/** Books several orders with the default package and recommended courier. */
export async function bulkShipOrders(orderIds: string[]): Promise<BulkShipResult> {
  return (
    await adminOrderRequest<BulkShipResult>("/api/admin/orders/shipments/bulk", {
      method: "POST",
      body: JSON.stringify({ orderIds }),
    })
  ).data;
}

/** Saves a Blob through a temporary link. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ReturnDecision = "APPROVED" | "REJECTED" | "COMPLETED";

export interface AdminReturn {
  id: string;
  orderId: string;
  reason: string;
  details: string | null;
  status: "REQUESTED" | ReturnDecision;
  adminNote: string | null;
  createdAt: string;
  order: {
    orderNumber: string;
    store: CategoryStore;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    total: number;
    paymentStatus: string;
  };
}

export async function listAdminReturns(query: { store?: CategoryStore; status?: string }): Promise<AdminReturn[]> {
  const params = new URLSearchParams();
  if (query.store) params.set("store", query.store);
  if (query.status) params.set("status", query.status);
  return (await adminOrderRequest<AdminReturn[]>(`/api/admin/returns?${params}`)).data;
}

export async function decideReturn(id: string, status: ReturnDecision, note?: string): Promise<void> {
  await adminOrderRequest(`/api/admin/returns/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status, note: note || null }),
  });
}
