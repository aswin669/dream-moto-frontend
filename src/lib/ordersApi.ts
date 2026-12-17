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

export interface PincodeCheck {
  pincode: string;
  deliverable: boolean;
  codAvailable: boolean;
  etaDays: number | null;
  /** False when couriers could not be asked; the order is then accepted. */
  checked: boolean;
}

/** Whether we deliver to a pincode, and whether cash on delivery is offered there. */
export async function checkPincode(pincode: string): Promise<PincodeCheck> {
  return orderRequest<PincodeCheck>(
    `/api/shipping/serviceability?pincode=${encodeURIComponent(pincode)}`,
    { method: "GET" },
    false
  );
}
