import { API_BASE_URL, getAdminToken } from "@/lib/adminAuth";
import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { UploadedMedia } from "@/types/product";

export async function uploadAdminMedia(file: File): Promise<UploadedMedia> {
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
  }

  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE_URL}/api/admin/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: UploadedMedia } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success" || !json.data?.url) {
    throw buildApiError(res.status, json, `Upload failed with status ${res.status}`);
  }

  return json.data;
}
