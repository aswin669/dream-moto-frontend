import { API_BASE_URL } from "@/lib/adminAuth";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CustomerSession, CustomerUser } from "@/types/order";

export const CUSTOMER_TOKEN_KEY = "dzone_customer_token";
export const CUSTOMER_USER_KEY = "dzone_customer_user";

export function getCustomerToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
}

export function getCustomerUser(): CustomerUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(CUSTOMER_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CustomerUser;
  } catch {
    return null;
  }
}

export function setCustomerSession(session: CustomerSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CUSTOMER_TOKEN_KEY, session.accessToken);
  window.localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(session.user));
}

export function clearCustomerSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  window.localStorage.removeItem(CUSTOMER_USER_KEY);
}

export async function registerCustomer(params: {
  email: string;
  password: string;
  name: string;
}): Promise<CustomerSession> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: params.email.trim(),
      password: params.password,
      name: params.name.trim(),
    }),
  });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: CustomerSession } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success" || !json.data?.accessToken) {
    throw buildApiError(res.status, json, `Registration failed (${res.status})`);
  }

  setCustomerSession(json.data);
  return json.data;
}

export async function loginCustomer(params: {
  email: string;
  password: string;
}): Promise<CustomerSession> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: params.email.trim(),
      password: params.password,
    }),
  });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: CustomerSession } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success" || !json.data?.accessToken) {
    throw buildApiError(res.status, json, `Login failed (${res.status})`);
  }

  setCustomerSession(json.data);
  return json.data;
}

export async function forgotPassword(email: string): Promise<{ message?: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: { message?: string } } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json, `Request failed (${res.status})`);
  }
  return json.data || {};
}

export async function resetPassword(params: {
  token: string;
  newPassword: string;
}): Promise<{ message?: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: params.token.trim(),
      newPassword: params.newPassword,
    }),
  });
  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: { message?: string } } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json, `Reset failed (${res.status})`);
  }
  return json.data || {};
}
