import { API_BASE_URL } from "@/lib/adminAuth";

interface PaymentSession {
  keyId: string;
  gatewayOrderId: string;
  amount: number;
  currency: string;
  checkoutId: string;
  prefill: { name: string; email: string; contact: string };
  orders: Array<{ id: string; orderNumber: string; store: string; total: number }>;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (resp: { error?: { description?: string; reason?: string } }) => void): void;
}

let lastFailure = "";

/** Why the last attempt in the payment window failed; empty when none did. */
export function lastPaymentFailure(): string {
  return lastFailure;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

export type OnlinePaymentOutcome = "paid" | "dismissed" | "unavailable";

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as
    | { status: string; data?: T; message?: string }
    | null;
  if (!res.ok || !json || json.status !== "success") {
    const err = new Error(json?.message || `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return json.data as T;
}

/** Whether the shop can take online payments; true when it cannot be asked. */
export async function onlinePaymentsEnabled(): Promise<boolean> {
  try {
    const json = await (await fetch(`${API_BASE_URL}/api/payments/config`)).json();
    return json?.data?.razorpay?.enabled !== false;
  } catch {
    return true;
  }
}

function loadRazorpay(): Promise<RazorpayConstructor> {
  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () =>
      w.Razorpay ? resolve(w.Razorpay) : reject(new Error("The payment window failed to load."));
    script.onerror = () => reject(new Error("The payment window failed to load."));
    document.head.appendChild(script);
  });
}

/**
 * Opens the payment gateway for everything unpaid in a checkout. "paid" only
 * after the backend verified the gateway signature.
 */
export async function payCheckoutOnline(
  checkoutId: string,
  storeName: string
): Promise<OnlinePaymentOutcome> {
  let session: PaymentSession;
  try {
    session = await post<PaymentSession>("/api/payments/razorpay/order", { checkoutId });
  } catch (err) {
    if ((err as { status?: number }).status === 503) return "unavailable";
    throw err;
  }

  const Razorpay = await loadRazorpay();
  return new Promise<OnlinePaymentOutcome>((resolve, reject) => {
    const rzp = new Razorpay({
      key: session.keyId,
      order_id: session.gatewayOrderId,
      amount: session.amount,
      currency: session.currency,
      name: storeName,
      description: `Order ${session.orders.map((o) => o.orderNumber).join(", ")}`,
      prefill: session.prefill,
      handler: async (response: RazorpayResponse) => {
        try {
          await post("/api/payments/razorpay/verify", response);
          resolve("paid");
        } catch (err) {
          reject(err);
        }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });
    lastFailure = "";
    // A failed attempt keeps the window open so the customer can try another method.
    rzp.on("payment.failed", (resp) => {
      lastFailure = resp?.error?.description || resp?.error?.reason || "Payment failed";
    });
    rzp.open();
  });
}
