import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken } from "@/lib/customerAuth";
import { customerFetch } from "@/lib/customerHttp";

const GUEST_CART_ID_KEY = "dzone_guest_cart_id";

/** This client serves the D-Zone storefront; every store has its own cart. */
const STORE = "d-zone";

export interface ServerCartItem {
  id: string;
  productId: string;
  size?: string | null;
  color?: string | null;
  qty: number;
  unitPrice?: number;
  availableStock?: number;
  store?: string;
  /** Storefront the item was added on; null for older items. */
  originStore?: string | null;
  product?: {
    id: string;
    name: string;
    slug?: string;
    image?: string;
    price?: number;
    store?: string;
    stores?: string[];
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

/** Only D-Zone's own items, should the server answer with every store's. */
function ownCart(cart: ServerCart): ServerCart {
  if (!Array.isArray(cart?.items)) return cart;
  const items = cart.items.filter((it) =>
    it.originStore
      ? it.originStore === STORE
      : (it.product?.stores ?? [it.product?.store ?? STORE]).includes(STORE)
  );
  if (items.length === cart.items.length) return cart;
  const subtotal = items.reduce(
    (sum, it) => sum + Number(it.unitPrice ?? it.product?.price ?? 0) * it.qty,
    0
  );
  return { ...cart, items, subtotal: Number(subtotal.toFixed(2)) };
}

async function cartRequest(
  path: string,
  init: RequestInit = {},
  includeGuestHeader = true
): Promise<ServerCart> {
  const headers = new Headers(init.headers);
  const token = getCustomerToken();
  if (includeGuestHeader || !token) {
    headers.set("x-cart-id", getGuestCartId());
  }

  const res = await customerFetch(`${path}?store=${STORE}`, { ...init, headers });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: ServerCart } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return ownCart(json.data as ServerCart);
}

export async function getCart(): Promise<ServerCart> {
  return cartRequest("/api/cart", { method: "GET" });
}

export async function addCartItem(payload: {
  productId: string;
  size?: string;
  color?: string;
  qty: number;
  store?: string;
}): Promise<ServerCart> {
  return cartRequest("/api/cart/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCartItemQty(
  itemId: string,
  qty: number
): Promise<ServerCart> {
  return cartRequest(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ qty }),
    }
  );
}

export async function removeCartItem(itemId: string): Promise<ServerCart> {
  return cartRequest(
    `/api/cart/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
    }
  );
}

export async function clearCart(): Promise<ServerCart> {
  return cartRequest("/api/cart", { method: "DELETE" });
}

/**
 * Moves the guest cart into the signed-in customer's. The server already has
 * the guest cart, so `items` is only for lines that never reached it.
 */
export async function mergeCart(
  items: Array<{ productId: string; size?: string; color?: string; qty: number; store?: string }> = []
): Promise<ServerCart> {
  return cartRequest(
    "/api/cart/merge",
    {
      method: "POST",
      body: JSON.stringify({ items }),
    },
    true
  );
}
