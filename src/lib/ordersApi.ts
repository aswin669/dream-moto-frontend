import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";
import { customerFetch } from "@/lib/customerHttp";
import type { CategoryStore } from "@/types/category";
import type {
  CreateOrderPayload,
  CreateOrderResponse,
  Order,
} from "@/types/order";

async function orderRequest<T>(
  path: string,
  init: RequestInit = {},
  requireAuth = false
): Promise<T> {
  const token = getCustomerToken();
  if (requireAuth && !token) {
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

export async function createOrder(
  payload: CreateOrderPayload
): Promise<CreateOrderResponse> {
  return orderRequest<CreateOrderResponse>(
    "/api/orders",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    false
  );
}

export async function getMyOrders(store?: CategoryStore): Promise<Order[]> {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  const data = await orderRequest<Order[]>(
    `/api/orders/my${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    true
  );
  return Array.isArray(data) ? data : [];
}

export async function getOrderById(id: string): Promise<Order> {
  return orderRequest<Order>(
    `/api/orders/${encodeURIComponent(id)}`,
    { method: "GET" },
    true
  );
}

export async function trackOrderByNumber(orderNumber: string): Promise<Order> {
  return orderRequest<Order>(
    `/api/orders/track/${encodeURIComponent(orderNumber)}`,
    { method: "GET" },
    false
  );
}

export async function cancelMyOrder(id: string, reason: string): Promise<Order> {
  return orderRequest<Order>(
    `/api/orders/${encodeURIComponent(id)}/cancel`,
    {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    },
    true
  );
}

/** Asks to send a delivered order back. */
export async function requestReturn(id: string, reason: string, details?: string): Promise<void> {
  await orderRequest(
    `/api/orders/${encodeURIComponent(id)}/return`,
    { method: "POST", body: JSON.stringify({ reason, details: details || undefined }) },
    true
  );
}

/** Saves the order's invoice (PDF) to the customer's device. */
export async function downloadInvoice(order: Pick<Order, "id" | "orderNumber">): Promise<void> {
  const res = await customerFetch(`/api/orders/${encodeURIComponent(order.id)}/invoice`);
  if (!res.ok) throw buildApiError(res.status, await res.json().catch(() => null));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = `invoice-${order.orderNumber}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

export interface PincodeCheck {
  pincode: string;
  deliverable: boolean;
  codAvailable: boolean;
  etaDays: number | null;
  /** False when couriers could not be asked; the order is then accepted. */
  checked: boolean;
}

export interface ShippingQuote {
  pincode: string;
  paymentMethod: "COD" | "ONLINE";
  /** Total delivery charge in rupees, exactly what the order will charge. */
  shippingFee: number;
  etaDays: number | null;
}

/** The exact delivery charge for these cart lines to this pincode. */
export async function quoteShipping(body: {
  pincode: string;
  paymentMethod: "COD" | "ONLINE";
  originStore: string;
  items: Array<{ productId: string; qty: number; originStore?: string; size?: string; color?: string }>;
}): Promise<ShippingQuote> {
  return orderRequest<ShippingQuote>(
    "/api/shipping/quote",
    { method: "POST", body: JSON.stringify(body) },
    false
  );
}

/** Whether we deliver to a pincode, and whether cash on delivery is offered there. */
export async function checkPincode(pincode: string): Promise<PincodeCheck> {
  return orderRequest<PincodeCheck>(
    `/api/shipping/serviceability?pincode=${encodeURIComponent(pincode)}`,
    { method: "GET" },
    false
  );
}
