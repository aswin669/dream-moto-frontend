import { API_BASE_URL, getAdminToken } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type {
  Category,
  CategoryListQuery,
  CategoryPayload,
  CategoryStatus,
} from "@/types/category";

export { ApiError as CategoryApiError };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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

export async function listCategories(query?: CategoryListQuery): Promise<Category[]> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.status) params.set("status", query.status);
  if (query?.search?.trim()) params.set("search", query.search.trim());

  const qs = params.toString();
  return request<Category[]>(`/api/admin/categories${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export async function getCategoryById(id: string): Promise<Category> {
  return request<Category>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: "GET",
  });
}

export async function createCategory(payload: CategoryPayload): Promise<Category> {
  return request<Category>("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCategory(
  id: string,
  payload: Partial<CategoryPayload>,
  method: "PATCH" | "PUT" = "PATCH"
): Promise<Category> {
  return request<Category>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method,
    body: JSON.stringify(payload),
  });
}

export async function updateCategoryStatus(
  id: string,
  status: CategoryStatus
): Promise<Category> {
  return request<Category>(
    `/api/admin/categories/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export async function deleteCategory(
  id: string
): Promise<{ id: string; deleted: boolean }> {
  return request<{ id: string; deleted: boolean }>(
    `/api/admin/categories/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}
