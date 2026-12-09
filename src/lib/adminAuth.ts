import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://dzone-backend.onrender.com"
).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "dzone_admin_token";
const USER_STORAGE_KEY = "dzone_admin_user";

export const ADMIN_SESSION_EVENT = "dzone:admin-session-change";

function emitSessionChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_SESSION_EVENT));
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AdminLoginResponse {
  accessToken: string;
  user: AdminUser;
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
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

export function setAdminSession(session: AdminLoginResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, session.accessToken);
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session.user));
  emitSessionChange();
}

export function clearAdminSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  emitSessionChange();
}

export async function loginAdmin(email: string, password: string): Promise<AdminLoginResponse> {
  const res = await fetch(`${API_BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: AdminLoginResponse } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success" || !json.data?.accessToken) {
    throw buildApiError(res.status, json, `Login failed (${res.status})`);
  }

  const session: AdminLoginResponse = {
    accessToken: json.data.accessToken,
    user: json.data.user,
  };
  setAdminSession(session);
  return session;
}
