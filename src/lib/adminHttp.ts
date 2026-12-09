import { API_BASE_URL, getAdminToken, refreshAdminSession } from "@/lib/adminAuth";
import { ApiError } from "@/lib/apiError";

export interface AdminFetchOptions {
  /** Throw 401 before sending when no access token is present. Default true. */
  requireAuth?: boolean;
}

/**
 * Authenticated fetch for admin endpoints.
 *
 * - Attaches the current access token (re-read on every attempt).
 * - On a 401 response, exchanges the refresh token for a new pair once and
 *   retries the request with the fresh access token.
 * - When no refresh token is available the original 401 response is returned
 *   untouched so callers keep their existing error handling.
 */
export async function adminFetch(
  path: string,
  init: RequestInit = {},
  options: AdminFetchOptions = {}
): Promise<Response> {
  const requireAuth = options.requireAuth ?? true;
  const token = getAdminToken();
  if (requireAuth && !token) {
    throw new ApiError("Admin authentication required.", 401, "UNAUTHORIZED");
  }

  const send = async (): Promise<Response> => {
    const current = getAdminToken();
    const headers = new Headers(init.headers);
    if (requireAuth && current) headers.set("Authorization", `Bearer ${current}`);
    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  };

  const res = await send();
  if (res.status === 401 && requireAuth && getAdminToken()) {
    try {
      await refreshAdminSession();
      return await send();
    } catch {
      // Refresh failed — session already cleared; fall through to the 401.
    }
  }
  return res;
}
