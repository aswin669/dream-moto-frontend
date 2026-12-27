import { API_BASE_URL } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CustomerSession, CustomerUser } from "@/types/order";

export const CUSTOMER_TOKEN_KEY = "dzone_customer_token";
export const CUSTOMER_USER_KEY = "dzone_customer_user";
const CUSTOMER_REFRESH_KEY = "dzone_customer_refresh";

export function getCustomerToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
}

export function getCustomerRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(CUSTOMER_REFRESH_KEY);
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
  if (session.refreshToken) {
    window.localStorage.setItem(CUSTOMER_REFRESH_KEY, session.refreshToken);
  } else {
    window.localStorage.removeItem(CUSTOMER_REFRESH_KEY);
  }
}

export function clearCustomerSession(): void {
  if (typeof window === "undefined") return;
  const refreshToken = window.localStorage.getItem(CUSTOMER_REFRESH_KEY);
  window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  window.localStorage.removeItem(CUSTOMER_USER_KEY);
  window.localStorage.removeItem(CUSTOMER_REFRESH_KEY);
  if (refreshToken) {
    // Best-effort revocation; the endpoint is idempotent.
    void fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
  }
}

let customerRefreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the stored customer refresh token for a new access + refresh
 * pair (rotation). Single-flight; rejects and clears the session when the
 * refresh token is invalid, expired, or already rotated.
 */
export function refreshCustomerSession(): Promise<string> {
  if (!customerRefreshInFlight) {
    customerRefreshInFlight = doRefreshCustomerSession().finally(() => {
      customerRefreshInFlight = null;
    });
  }
  return customerRefreshInFlight;
}

async function doRefreshCustomerSession(): Promise<string> {
  const before = getCustomerRefreshToken();
  if (typeof navigator === "undefined" || !navigator.locks) return exchangeCustomerSession();
  // A refresh token works once. One tab at a time, so a second open tab
  // uses the new token instead of being signed out.
  return navigator.locks.request("doRefreshCustomerSession", async () => {
    const access = getCustomerToken();
    if (access && getCustomerRefreshToken() !== before) return access;
    return exchangeCustomerSession();
  });
}

async function exchangeCustomerSession(): Promise<string> {
  const refreshToken = getCustomerRefreshToken();
  if (!refreshToken) {
    throw new ApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
  }

  const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  const json = (await res.json().catch(() => null)) as
    | ({
        status: string;
        data?: { accessToken?: string; refreshToken?: string };
      } & ApiErrorPayload)
    | null;

  if (!res.ok || !json || json.status !== "success" || !json.data?.accessToken) {
    clearCustomerSession();
    throw buildApiError(res.status, json, "Session expired. Please sign in again.");
  }

  window.localStorage.setItem(CUSTOMER_TOKEN_KEY, json.data.accessToken);
  window.localStorage.setItem(
    CUSTOMER_REFRESH_KEY,
    json.data.refreshToken || refreshToken
  );
  return json.data.accessToken;
}

export async function registerCustomer(params: {
  email: string;
  password: string;
  name: string;
  phone?: string;
}): Promise<CustomerSession> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: params.email.trim(),
      password: params.password,
      name: params.name.trim(),
      phone: params.phone?.trim() || undefined,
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

/** Confirms the email address a verification link was sent to. */
export async function verifyEmail(token: string): Promise<{ message?: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/verify-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: { message?: string } } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json, "Your email could not be verified.");
  }
  return json.data || {};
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
