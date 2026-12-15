import { type AdminUser } from "@/lib/adminAuth";
import { adminFetch } from "@/lib/adminHttp";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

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
  /** Storefronts this admin may manage; empty = all. */
  allowedStores?: CategoryStore[];
  createdAt?: string;
}

/** The signed-in admin as returned by /api/admin/auth/me. */
export interface AdminProfile extends AdminStaffUser {
  role: AdminRole;
  allowedStores: CategoryStore[];
  /** Catalog permission keys the role grants (legacy keys expanded). */
  effectivePermissions: string[];
}

export interface PermissionDefinition {
  key: string;
  group: string;
  label: string;
}

async function rbacRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await adminFetch(path, init);

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return json.data as T;
}


export const getAdminMe = () =>
  rbacRequest<AdminProfile>("/api/admin/auth/me", { method: "GET" });

export const listPermissionCatalog = () =>
  rbacRequest<PermissionDefinition[]>("/api/admin/roles/permissions", {
    method: "GET",
  });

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

export const updateAdminRole = (
  id: string,
  payload: Partial<{ name: string; description: string; permissions: string[] }>
) =>
  rbacRequest<AdminRole>(`/api/admin/roles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const listAdminUsers = () =>
  rbacRequest<AdminStaffUser[]>("/api/admin/users", { method: "GET" });

export const createAdminUser = (payload: {
  name: string;
  email: string;
  password: string;
  roleId: string;
  allowedStores?: CategoryStore[];
}) =>
  rbacRequest<AdminStaffUser>("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAdminUser = (
  id: string,
  payload: Partial<{
    name: string;
    email: string;
    password: string;
    roleId: string;
    allowedStores: CategoryStore[];
  }>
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
