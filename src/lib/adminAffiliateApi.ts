import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type {
  AffiliateCoupon,
  AffiliateOverview,
  Commission,
  CommissionStatus,
  CouponType,
  DateRangeValue,
  Influencer,
  InfluencerDetail,
  InfluencerStatus,
  Payout,
  PayoutMethod,
  PayoutStatus,
  ReferralClick,
  SocialProfile,
} from "@/types/affiliate";
import type { CategoryStore } from "@/types/category";

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}

const BASE = "/api/admin/affiliate";

async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: PageMeta }> {
  const res = await adminFetch(`${BASE}${path}`, {
    ...init,
    headers: init.body ? { "Content-Type": "application/json", ...(init.headers ?? {}) } : init.headers,
  });
  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T; meta?: PageMeta } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }
  return { data: json.data as T, meta: json.meta };
}

async function paged<T>(path: string): Promise<Paged<T>> {
  const res = await request<T[]>(path);
  return {
    data: res.data ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });
const patch = (body: unknown): RequestInit => ({ method: "PATCH", body: JSON.stringify(body) });

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** The header's date preset as from/to (YYYY-MM-DD, UTC, inclusive). */
export function rangeToQuery(range: DateRangeValue): { from?: string; to?: string } {
  if (range.preset === "custom") return { from: range.from || undefined, to: range.to || undefined };
  const days = { today: 0, "7d": 6, "30d": 29, "90d": 89 }[range.preset];
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  return { from: isoDay(from), to: isoDay(to) };
}

// Overview -------------------------------------------------------------------

export async function getAffiliateOverview(q: { store?: CategoryStore; from?: string; to?: string }) {
  return (await request<AffiliateOverview>(`/overview${qs(q)}`)).data;
}

// Influencers ----------------------------------------------------------------

export interface InfluencerInput {
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  city?: string | null;
  country?: string | null;
  niche?: string | null;
  notes?: string | null;
  referralCode?: string | null;
  commissionRate: number;
  cookieDays: number;
  socialProfiles: SocialProfile[];
}

export function listInfluencers(q: {
  search?: string;
  status?: InfluencerStatus;
  store?: CategoryStore;
  page?: number;
  limit?: number;
}) {
  return paged<Influencer>(`/influencers${qs(q)}`);
}

export async function getInfluencer(id: string, store?: CategoryStore) {
  return (await request<InfluencerDetail>(`/influencers/${encodeURIComponent(id)}${qs({ store })}`)).data;
}

export async function createInfluencer(body: InfluencerInput) {
  return (await request<Influencer>("/influencers", post(body))).data;
}

export async function updateInfluencer(id: string, body: Partial<InfluencerInput>) {
  return (await request<Influencer>(`/influencers/${encodeURIComponent(id)}`, patch(body))).data;
}

export async function setInfluencerStatus(id: string, status: InfluencerStatus, reason?: string) {
  return (
    await request<Influencer>(
      `/influencers/${encodeURIComponent(id)}/status`,
      post({ status, reason: reason || null })
    )
  ).data;
}

// Coupons --------------------------------------------------------------------

export async function listAffiliateCoupons(q: { influencerId?: string; search?: string; store?: CategoryStore }) {
  return (await request<AffiliateCoupon[]>(`/coupons${qs(q)}`)).data ?? [];
}

export async function createAffiliateCoupon(body: {
  influencerId: string;
  code: string;
  store: CategoryStore | null;
  type: CouponType;
  value: number;
  minOrder?: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  expiryDate: string;
}) {
  return (await request<AffiliateCoupon>("/coupons", post(body))).data;
}

export async function setAffiliateCouponActive(id: string, isActive: boolean) {
  return (await request<AffiliateCoupon>(`/coupons/${encodeURIComponent(id)}`, patch({ isActive }))).data;
}

// Clicks ---------------------------------------------------------------------

export function listReferralClicks(q: {
  influencerId?: string;
  store?: CategoryStore;
  converted?: boolean;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  return paged<ReferralClick>(`/clicks${qs(q)}`);
}

// Commissions ----------------------------------------------------------------

export function listCommissions(q: {
  influencerId?: string;
  status?: CommissionStatus;
  store?: CategoryStore;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  return paged<Commission>(`/commissions${qs(q)}`);
}

export async function approveCommission(id: string) {
  return (await request<Commission>(`/commissions/${encodeURIComponent(id)}/approve`, post({}))).data;
}

export async function reverseCommission(id: string, reason: string) {
  return (await request<Commission>(`/commissions/${encodeURIComponent(id)}/reverse`, post({ reason }))).data;
}

export async function approveDueCommissions() {
  return (await request<{ approved: number }>("/commissions/approve-due", post({}))).data.approved;
}

// Payouts --------------------------------------------------------------------

export function listPayouts(q: { influencerId?: string; status?: PayoutStatus; page?: number; limit?: number }) {
  return paged<Payout>(`/payouts${qs(q)}`);
}

export async function createPayout(body: {
  influencerId: string;
  commissionIds: string[];
  method: PayoutMethod;
  transactionRef?: string | null;
  notes?: string | null;
  markPaid: boolean;
}) {
  return (await request<Payout>("/payouts", post(body))).data;
}

export async function markPayoutPaid(id: string, transactionRef: string) {
  return (await request<Payout>(`/payouts/${encodeURIComponent(id)}/mark-paid`, post({ transactionRef }))).data;
}

export async function cancelPayout(id: string) {
  return (await request<Payout>(`/payouts/${encodeURIComponent(id)}/cancel`, post({}))).data;
}

/** The public referral link for a code (works on any storefront). */
export function referralLink(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}
