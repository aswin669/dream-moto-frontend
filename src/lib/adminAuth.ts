import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://dzone-backend-sg.onrender.com"
).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "dzone_admin_token";
const USER_STORAGE_KEY = "dzone_admin_user";
const REFRESH_TOKEN_STORAGE_KEY = "dzone_admin_refresh";

export const ADMIN_SESSION_EVENT = "dzone:admin-session-change";

function emitSessionChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_SESSION_EVENT));
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  // The API returns the role object; older stored sessions may hold a name.
  role: string | { name?: string; permissions?: string[] };
}

export interface AdminLoginResponse {
  accessToken: string;
  refreshToken?: string;
  user: AdminUser;
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getAdminRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
}

export function isAdminTokenActive(): boolean {
  const token = getAdminToken();
  if (!token) return false;
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    ) as { exp?: number };
    if (typeof payload.exp === "number") {
      return payload.exp * 1000 > Date.now();
    }
  } catch {
    // Not a JWT or malformed — let the backend decide.
  }
  return true;
}

export function getAdminUser(): AdminUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

function storeTokens(accessToken: string, refreshToken?: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  if (refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  } else {
    window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  }
  emitSessionChange();
}

export function setAdminSession(session: AdminLoginResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session.user));
  storeTokens(session.accessToken, session.refreshToken);
}

export async function clearAdminSession(): Promise<boolean> {
  if (typeof window === "undefined") return true;
  const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  const accessToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);

  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);

  // Clear any non-HttpOnly auth cookies if set
  if (typeof document !== "undefined") {
    for (const name of ["dzone_admin_token", "dzone_admin_refresh", "accessToken", "refreshToken"]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
    }
  }

  emitSessionChange();

  if (refreshToken || accessToken) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await fetch(`${API_BASE_URL}/api/admin/auth/logout`, {
        method: "POST",
        headers,
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
  return true;
}

let refreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the stored refresh token for a new access + refresh pair
 * (rotation). Single-flight so concurrent 401s trigger one refresh.
 * Resolves with the new access token; rejects (and clears the session)
 * when the refresh token is invalid, expired, or already rotated.
 */
export function refreshAdminSession(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = doRefreshAdminSession().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function doRefreshAdminSession(): Promise<string> {
  const before = getAdminRefreshToken();
  if (typeof navigator === "undefined" || !navigator.locks) return exchangeAdminSession();
  // A refresh token works once. One tab at a time, so a second open tab
  // uses the new token instead of being signed out.
  return navigator.locks.request("doRefreshAdminSession", async () => {
    const access = getAdminToken();
    if (access && getAdminRefreshToken() !== before) return access;
    return exchangeAdminSession();
  });
}

async function exchangeAdminSession(): Promise<string> {
  const refreshToken = getAdminRefreshToken();
  if (!refreshToken) {
    throw new ApiError("Admin session expired. Please sign in again.", 401, "UNAUTHORIZED");
  }

  const res = await fetch(`${API_BASE_URL}/api/admin/auth/refresh`, {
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
    clearAdminSession();
    throw buildApiError(res.status, json, "Admin session expired. Please sign in again.");
  }

  window.localStorage.setItem(TOKEN_STORAGE_KEY, json.data.accessToken);
  window.localStorage.setItem(
    REFRESH_TOKEN_STORAGE_KEY,
    json.data.refreshToken || refreshToken
  );
  emitSessionChange();
  return json.data.accessToken;
}

export async function loginAdmin(email: string, password: string): Promise<AdminLoginResponse> {
  const res = await fetch(`${API_BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const json = (await res.json().catch(() => null)) as
    | ({
        status: string;
        data?: AdminLoginResponse & { admin?: AdminUser };
      } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success" || !json.data?.accessToken) {
    throw buildApiError(res.status, json, `Login failed (${res.status})`);
  }

  const session: AdminLoginResponse = {
    accessToken: json.data.accessToken,
    refreshToken: json.data.refreshToken,
    // The API returns the profile as `admin`.
    user: json.data.admin ?? json.data.user,
  };
  setAdminSession(session);
  return session;
}
