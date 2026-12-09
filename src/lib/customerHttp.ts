import { API_BASE_URL } from "@/lib/adminAuth";
import {
  getCustomerToken,
  refreshCustomerSession,
} from "@/lib/customerAuth";

export interface CustomerFetchOptions {
  /** Attach the customer access token when present. Default true. */
  attachAuth?: boolean;
}

/**
 * Fetch for customer-facing endpoints.
 *
 * Attaches the customer access token when present and, on a 401, exchanges
 * the refresh token for a new pair once and retries. When no refresh token
 * is available the original 401 response is returned untouched.
 */
export async function customerFetch(
  path: string,
  init: RequestInit = {},
  options: CustomerFetchOptions = {}
): Promise<Response> {
  const attachAuth = options.attachAuth ?? true;

  const send = async (): Promise<Response> => {
    const headers = new Headers(init.headers);
    const token = attachAuth ? getCustomerToken() : null;
    if (token) headers.set("Authorization", `Bearer ${token}`);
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
  if (res.status === 401 && attachAuth && getCustomerToken()) {
    try {
      await refreshCustomerSession();
      return await send();
    } catch {
      // Refresh failed — session already cleared; fall through to the 401.
    }
  }
  return res;
}
