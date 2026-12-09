import { API_BASE_URL, getAdminToken, type AdminUser } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";

export interface AdminRole {
  id: string;
  name: string;
  description?: string;
  permissions: string[];
}

export interface AdminStaffUser {
  id: string;
  name: string;
  email: string;
  roleId?: string;
  role?: string | AdminRole;
  status?: string;
  createdAt?: string;
}

async function rbacRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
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

export const getAdminMe = () =>
  rbacRequest<AdminUser>("/api/admin/auth/me", { method: "GET" });

export const listAdminRoles = () =>
  rbacRequest<AdminRole[]>("/api/admin/roles", { method: "GET" });

export const createAdminRole = (payload: {
  name: string;
  description?: string;
  permissions: string[];
}) =>
  rbacRequest<AdminRole>("/api/admin/roles", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const listAdminUsers = () =>
  rbacRequest<AdminStaffUser[]>("/api/admin/users", { method: "GET" });

export const createAdminUser = (payload: {
  name: string;
  email: string;
  password: string;
  roleId: string;
}) =>
  rbacRequest<AdminStaffUser>("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAdminUser = (
  id: string,
  payload: Partial<{ name: string; email: string; password: string; roleId: string }>
) =>
  rbacRequest<AdminStaffUser>(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteAdminUser = (id: string) =>
  rbacRequest<{ id: string; deleted: boolean }>(
    `/api/admin/users/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
