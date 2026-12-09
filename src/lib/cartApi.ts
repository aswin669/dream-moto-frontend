import { API_BASE_URL } from "@/lib/adminAuth";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";

const GUEST_CART_ID_KEY = "dzone_guest_cart_id";

export interface ServerCartItem {
  id: string;
  productId: string;
  size?: string | null;
  color?: string | null;
  qty: number;
  unitPrice?: number;
  availableStock?: number;
  store?: string;
  product?: {
    id: string;
    name: string;
    slug?: string;
    image?: string;
    price?: number;
    store?: string;
  };
}

export interface ServerCart {
  id?: string;
  items: ServerCartItem[];
  subtotal?: number;
  storeSubtotals?: Record<string, number>;
}

export function getGuestCartId(): string {
  if (typeof window === "undefined") return "guest-ssr";
  let id = window.localStorage.getItem(GUEST_CART_ID_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `guest-${crypto.randomUUID()}`
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(GUEST_CART_ID_KEY, id);
  }
  return id;
}

async function cartRequest<T>(
  path: string,
  init: RequestInit = {},
  includeGuestHeader = true
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getCustomerToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (includeGuestHeader || !token) {
    headers.set("x-cart-id", getGuestCartId());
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

export async function getCart(): Promise<ServerCart> {
  return cartRequest<ServerCart>("/api/cart", { method: "GET" });
}

export async function addCartItem(payload: {
  productId: string;
  size?: string;
  color?: string;
  qty: number;
}): Promise<ServerCart> {
  return cartRequest<ServerCart>("/api/cart/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCartItemQty(
  itemId: string,
  qty: number
): Promise<ServerCart> {
  return cartRequest<ServerCart>(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ qty }),
    }
  );
}

export async function removeCartItem(itemId: string): Promise<ServerCart> {
  return cartRequest<ServerCart>(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
    }
  );
}

export async function clearCart(): Promise<ServerCart> {
  return cartRequest<ServerCart>("/api/cart", { method: "DELETE" });
}

export async function mergeCart(
  items: Array<{ productId: string; size?: string; color?: string; qty: number }> = []
): Promise<ServerCart> {
  return cartRequest<ServerCart>(
    "/api/cart/merge",
    {
      method: "POST",
      body: JSON.stringify({ items }),
    },
    true
  );
}
