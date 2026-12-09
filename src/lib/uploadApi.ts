import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { UploadedMedia } from "@/types/product";

export async function uploadAdminMedia(file: File): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await adminFetch("/api/admin/upload", {
    method: "POST",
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
