import { ApiError, buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import { getCustomerToken, getCustomerUser, setCustomerSession } from "@/lib/customerAuth";
import { customerFetch } from "@/lib/customerHttp";

export interface CustomerProfile {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role?: string;
  emailVerified?: boolean;
}

export interface SavedAddress {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  type?: string;
  isDefault?: boolean;
}

async function accountRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getCustomerToken();
  if (!token) {
    throw new ApiError("Customer sign in required.", 401, "UNAUTHORIZED");
  }

  const res = await customerFetch(path, init);

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return json.data as T;
}

export const getAccountMe = () =>
  accountRequest<CustomerProfile>("/api/account/me", { method: "GET" });

export const updateAccountMe = (payload: { name?: string; phone?: string | null }) =>
  accountRequest<CustomerProfile>("/api/account/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const listAddresses = () =>
  accountRequest<SavedAddress[]>("/api/account/addresses", { method: "GET" });

export const createAddress = (payload: Omit<SavedAddress, "id">) =>
  accountRequest<SavedAddress>("/api/account/addresses", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAddress = (
  id: string,
  payload: Partial<Omit<SavedAddress, "id">>
) =>
  accountRequest<SavedAddress>(
    `/api/account/addresses/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

export const deleteAddress = (id: string) =>
  accountRequest<{ id: string; deleted: boolean }>(
    `/api/account/addresses/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

/** Changes the password; other devices are signed out and this one stays signed in. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const tokens = await accountRequest<{ accessToken: string; refreshToken: string }>(
    "/api/auth/change-password",
    { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }
  );
  const user = getCustomerUser();
  if (user) setCustomerSession({ ...tokens, user });
}

export const sendEmailVerification = () =>
  accountRequest<{ message: string }>("/api/auth/verify-email/send", { method: "POST" });
