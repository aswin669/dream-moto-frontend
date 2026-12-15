import { adminFetch } from "@/lib/adminHttp";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type {
  Category,
  CategoryListQuery,
  CategoryPayload,
  CategoryStatus,
  CategoryStore,
  CategoryStoreImpact,
  SubcategoryPayload,
} from "@/types/category";

export { ApiError as CategoryApiError };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await adminFetch(path, init);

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

export async function createSubcategory(
  parentId: string,
  payload: SubcategoryPayload
): Promise<Category> {
  return request<Category>(
    `/api/admin/categories/${encodeURIComponent(parentId)}/subcategories`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

/** Preview what removing `store` from a category would affect. */
export async function getCategoryStoreImpact(
  id: string,
  store: CategoryStore
): Promise<CategoryStoreImpact> {
  return request<CategoryStoreImpact>(
    `/api/admin/categories/${encodeURIComponent(id)}/impact?store=${encodeURIComponent(store)}`,
    { method: "GET" }
  );
}
