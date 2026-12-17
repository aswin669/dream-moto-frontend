import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { PageMeta } from "@/lib/adminAffiliateApi";
import type {
  AffiliateProgramConfig,
  ApplicationDetail,
  ApplicationListItem,
  ApplicationStatus,
  CouponType,
  SocialPlatform,
} from "@/types/affiliate";
import type { CategoryStore } from "@/types/category";

const BASE = "/api/admin/influencer-applications";

type Envelope<T> = { status: string; data?: T; meta?: PageMeta; counts?: Record<ApplicationStatus, number> } & ApiErrorPayload;

async function request<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  const res = await adminFetch(`${BASE}${path}`, {
    ...init,
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
  });
  const json = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !json || json.status !== "success") throw buildApiError(res.status, json);
  return json;
}

const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export interface ApplicationListParams {
  status?: ApplicationStatus;
  platform?: SocialPlatform;
  category?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface ApplicationList {
  data: ApplicationListItem[];
  meta: PageMeta;
  counts: Record<ApplicationStatus, number>;
}

export interface ApproveApplicationInput {
  referralCode?: string | null;
  commissionRate?: number;
  cookieDays?: number;
  note?: string | null;
  coupon?: {
    code: string;
    store: CategoryStore | null;
    type: CouponType;
    value: number;
    minOrder?: number;
    maxDiscount?: number | null;
    usageLimit?: number | null;
    expiryDate: string;
  } | null;
}

const EMPTY_COUNTS: Record<ApplicationStatus, number> = {
  PENDING: 0,
  UNDER_REVIEW: 0,
  INFO_REQUESTED: 0,
  APPROVED: 0,
  REJECTED: 0,
  WITHDRAWN: 0,
};

export const adminApplicationsApi = {
  async list(params: ApplicationListParams = {}): Promise<ApplicationList> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const json = await request<ApplicationListItem[]>(`?${qs.toString()}`);
    return {
      data: json.data ?? [],
      meta: json.meta ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
      counts: { ...EMPTY_COUNTS, ...(json.counts ?? {}) },
    };
  },

  /** Applications waiting for someone: pending plus applicant replies to review. */
  async pendingCount(): Promise<number> {
    const { counts } = await adminApplicationsApi.list({ limit: 1 });
    return counts.PENDING;
  },

  detail: async (id: string) => (await request<ApplicationDetail>(`/${id}`)).data!,
  startReview: async (id: string) => (await request<ApplicationDetail>(`/${id}/start-review`, send("POST", {}))).data!,
  requestInfo: async (id: string, message: string) =>
    (await request<ApplicationDetail>(`/${id}/request-info`, send("POST", { message }))).data!,
  approve: async (id: string, input: ApproveApplicationInput) =>
    (await request<ApplicationDetail>(`/${id}/approve`, send("POST", input))).data!,
  reject: async (id: string, reason: string) =>
    (await request<ApplicationDetail>(`/${id}/reject`, send("POST", { reason }))).data!,
  addNote: async (id: string, body: string) =>
    (await request<ApplicationDetail>(`/${id}/notes`, send("POST", { body }))).data!,

  program: async () => (await request<AffiliateProgramConfig>("/program")).data!,
  updateProgram: async (patch: Partial<AffiliateProgramConfig>) =>
    (await request<AffiliateProgramConfig>("/program", send("PUT", patch))).data!,
};
