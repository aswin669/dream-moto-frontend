import { adminFetch } from "@/lib/adminHttp";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

export interface AnalyticsOverview {
  totalRevenue?: number;
  ordersCount?: number;
  customersCount?: number;
  lowStockCount?: number;
  avgOrderValue?: number;
  [key: string]: unknown;
}

export interface ContactInquiry {
  id: string;
  store?: CategoryStore;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "NEW" | "RESOLVED" | string;
  createdAt?: string;
}

async function acRequest<T>(
  path: string,
  init: RequestInit = {},
  requireAdmin = false
): Promise<T> {
  const res = await adminFetch(path, init, { requireAuth: requireAdmin });

  const json = (await res.json().catch(() => null)) as
    | ({ status: string; data?: T } & ApiErrorPayload)
    | null;
  if (!res.ok || !json || json.status !== "success") {
    throw buildApiError(res.status, json);
  }

  return json.data as T;
}

export async function getAdminAnalyticsOverview(query?: {
  store?: CategoryStore;
  days?: number;
}): Promise<AnalyticsOverview> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.days !== undefined) params.set("days", String(query.days));
  const qs = params.toString();
  return acRequest<AnalyticsOverview>(
    `/api/admin/analytics/overview${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    true
  );
}

export async function subscribeNewsletter(email: string, store: CategoryStore): Promise<void> {
  await acRequest("/api/newsletter", { method: "POST", body: JSON.stringify({ email, store }) });
}

export async function submitContactForm(payload: {
  store?: CategoryStore;
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<ContactInquiry> {
  return acRequest<ContactInquiry>("/api/contact", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminContacts(query?: {
  status?: string;
}): Promise<ContactInquiry[]> {
  const qs = query?.status ? `?status=${encodeURIComponent(query.status)}` : "";
  const data = await acRequest<ContactInquiry[]>(
    `/api/admin/contacts${qs}`,
    { method: "GET" },
    true
  );
  return Array.isArray(data) ? data : [];
}

export async function updateAdminContactStatus(
  id: string,
  status: string
): Promise<ContactInquiry> {
  return acRequest<ContactInquiry>(
    `/api/admin/contacts/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
    true
  );
}

// Section 21: Visitor Analytics, Dashboard, Audit Logs, Notifications & Global Search
export interface VisitorAnalytics {
  totalVisitors?: number;
  uniqueVisitors?: number;
  pageViews?: number;
  sessions?: number;
  avgSessionDuration?: string;
  bounceRate?: string;
  devices?: Array<{ type: string; count?: number; percent: number }>;
  trafficSources?: Array<{ source: string; count?: number; percent: number }>;
  topPages?: Array<{ path: string; title?: string; views: number }>;
  [key: string]: unknown;
}

export interface DashboardAnalytics {
  kpis?: Record<string, number>;
  dailySales?: Array<{ label: string; date?: string; revenue: number; orders?: number }>;
  monthlyRevenue?: Array<{ label: string; month?: string; revenue: number; orders?: number }>;
  topProducts?: Array<{
    productId: string;
    name: string;
    image?: string;
    unitsSold?: number;
    revenue?: number;
    stock?: number;
  }>;
  categoryBreakdown?: Array<{
    categoryId?: string;
    name: string;
    revenue: number;
    percent: number;
  }>;
  revenueByStorefront?: Array<{
    store: CategoryStore;
    revenue: number;
    orders: number;
    percent: number;
  }>;
  [key: string]: unknown;
}

export interface AdminAuditLog {
  id: string;
  createdAt: string;
  action: string;
  resource?: string;
  resourceId?: string;
  store?: string;
  ipAddress?: string;
  adminUser?: { id?: string; name?: string; email?: string; role?: string };
}

export interface AdminLoginHistoryItem {
  id: string;
  createdAt: string;
  email: string;
  role?: string;
  status: string;
  ipAddress?: string;
  failureReason?: string | null;
}

export interface AdminNotification {
  id: string;
  title: string;
  message?: string;
  type?: string;
  isRead?: boolean;
  link?: string;
  createdAt?: string;
}

export interface AdminSearchResponse {
  products?: Array<{ id: string; name: string; sku?: string; price?: number }>;
  orders?: Array<{ id: string; orderNumber?: string; orderStatus?: string; total?: number }>;
  customers?: Array<{ id: string; name: string; email?: string; totalSpent?: number }>;
}

export async function getAdminVisitorAnalytics(query?: {
  store?: CategoryStore;
  days?: number;
}): Promise<VisitorAnalytics> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.days !== undefined) params.set("days", String(query.days));
  const qs = params.toString();
  return acRequest<VisitorAnalytics>(
    `/api/admin/analytics/visitors${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    true
  );
}

export async function getAdminDashboardAnalytics(query?: {
  store?: CategoryStore;
  range?: "daily" | "monthly";
  days?: number;
}): Promise<DashboardAnalytics> {
  const params = new URLSearchParams();
  if (query?.store) params.set("store", query.store);
  if (query?.range) params.set("range", query.range);
  if (query?.days !== undefined) params.set("days", String(query.days));
  const qs = params.toString();
  return acRequest<DashboardAnalytics>(
    `/api/admin/analytics/dashboard${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    true
  );
}

export async function listAdminAuditLogs(query?: {
  page?: number;
  limit?: number;
}): Promise<{ items: AdminAuditLog[]; meta?: Record<string, number> }> {
  const params = new URLSearchParams();
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));
  const qs = params.toString();
  const data = await acRequest<
    AdminAuditLog[] | { items: AdminAuditLog[]; meta?: Record<string, number> }
  >(`/api/admin/audit-logs${qs ? `?${qs}` : ""}`, { method: "GET" }, true);
  if (Array.isArray(data)) return { items: data };
  return { items: data?.items || [], meta: data?.meta };
}

export async function listAdminLoginHistory(query?: {
  page?: number;
  limit?: number;
}): Promise<{ items: AdminLoginHistoryItem[]; meta?: Record<string, number> }> {
  const params = new URLSearchParams();
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));
  const qs = params.toString();
  const data = await acRequest<
    AdminLoginHistoryItem[] | { items: AdminLoginHistoryItem[]; meta?: Record<string, number> }
  >(`/api/admin/login-history${qs ? `?${qs}` : ""}`, { method: "GET" }, true);
  if (Array.isArray(data)) return { items: data };
  return { items: data?.items || [], meta: data?.meta };
}

export async function listAdminNotifications(
  store?: CategoryStore
): Promise<AdminNotification[]> {
  const qs = store ? `?store=${encodeURIComponent(store)}` : "";
  const data = await acRequest<AdminNotification[] | { items: AdminNotification[] }>(
    `/api/admin/notifications${qs}`,
    { method: "GET" },
    true
  );
  if (Array.isArray(data)) return data;
  return data?.items || [];
}

export async function markAdminNotificationRead(id: string): Promise<void> {
  await acRequest(
    `/api/admin/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" },
    true
  );
}

export async function markAllAdminNotificationsRead(
  store?: CategoryStore
): Promise<void> {
  await acRequest(
    "/api/admin/notifications/read-all",
    {
      method: "POST",
      body: JSON.stringify(store ? { store } : {}),
    },
    true
  );
}

export async function globalAdminSearch(query: {
  q: string;
  store?: CategoryStore;
  limit?: number;
}): Promise<AdminSearchResponse> {
  const params = new URLSearchParams();
  params.set("q", query.q);
  if (query.store) params.set("store", query.store);
  if (query.limit) params.set("limit", String(query.limit));
  return acRequest<AdminSearchResponse>(
    `/api/admin/search?${params.toString()}`,
    { method: "GET" },
    true
  );
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  store: CategoryStore;
  createdAt: string;
}

export const listNewsletterSubscribers = (store?: CategoryStore) =>
  acRequest<NewsletterSubscriber[]>(`/api/admin/newsletter${store ? `?store=${store}` : ""}`, { method: "GET" }, true);

export const deleteNewsletterSubscriber = (id: string) =>
  acRequest<{ id: string }>(`/api/admin/newsletter/${encodeURIComponent(id)}`, { method: "DELETE" }, true);
