"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Lock,
  LogOut,
  RefreshCw,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  type AdminLoginResponse,
  type AdminUser,
} from "@/lib/adminAuth";
import {
  getAdminAnalyticsOverview,
  getAdminDashboardAnalytics,
  getAdminVisitorAnalytics,
  listAdminContacts,
  updateAdminContactStatus,
  type AnalyticsOverview,
  type ContactInquiry,
  type DashboardAnalytics,
  type VisitorAnalytics,
} from "@/lib/analyticsAndContactApi";
import {
  deleteAdminReview,
  listAdminReviews,
  moderateAdminReview,
  type ProductReview,
} from "@/lib/reviewsApi";
import { STOREFRONT_OPTIONS, type CategoryStore } from "@/types/category";

export default function AdminReportsPage() {
  const { notify } = useAffiliateStore();
  const { selectedBrand, brandOptions } = useAdminBrand();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const [days, setDays] = useState("30");
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [dashboard, setDashboard] = useState<DashboardAnalytics | null>(null);
  const [visitors, setVisitors] = useState<VisitorAnalytics | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [contacts, setContacts] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
  }, [selectedBrand]);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
    if (!token) setLoading(false);
  }, []);

  const fetchAll = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    const storeParam = storeFilter === "All" ? undefined : storeFilter;
    try {
      const [ov, dash, vis, rev, con] = await Promise.all([
        getAdminAnalyticsOverview({
          store: storeParam,
          days: Number(days) || 30,
        }).catch(() => null),
        getAdminDashboardAnalytics({
          store: storeParam,
          range: "daily",
          days: Number(days) || 30,
        }).catch(() => null),
        getAdminVisitorAnalytics({
          store: storeParam,
          days: Number(days) || 30,
        }).catch(() => null),
        listAdminReviews({ store: storeParam }).catch(() => []),
        listAdminContacts().catch(() => []),
      ]);
      setOverview(ov);
      setDashboard(dash);
      setVisitors(vis);
      setReviews(Array.isArray(rev) ? rev : []);
      setContacts(Array.isArray(con) ? con : []);
    } finally {
      setLoading(false);
    }
  }, [storeFilter, days]);

  useEffect(() => {
    if (hasToken) fetchAll();
  }, [hasToken, fetchAll]);

  const handleModerate = async (
    review: ProductReview,
    patch: { status?: string; isFeatured?: boolean }
  ) => {
    try {
      const updated = await moderateAdminReview(review.id, patch);
      setReviews((prev) =>
        prev.map((r) => (r.id === review.id ? { ...r, ...updated } : r))
      );
      notify("Review updated.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update review.",
        "error"
      );
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteAdminReview(id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      notify("Review deleted.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to delete review.",
        "error"
      );
    }
  };

  const handleResolveInquiry = async (inq: ContactInquiry) => {
    const nextStatus = inq.status === "RESOLVED" ? "NEW" : "RESOLVED";
    try {
      const updated = await updateAdminContactStatus(inq.id, nextStatus);
      setContacts((prev) =>
        prev.map((c) => (c.id === inq.id ? { ...c, ...updated } : c))
      );
      notify(`Inquiry marked ${nextStatus}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update inquiry.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Analytics, Reviews &amp; Inquiries
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            Live backend overview, customer product review moderation, and
            contact inquiries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasToken ? (
            <>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs text-[#4B5563]">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{adminUser?.email || "Admin authenticated"}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearAdminSession();
                  setHasToken(false);
                  setAdminUser(null);
                  notify("Signed out.");
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              <Lock className="w-4 h-4" />
              Admin Sign In
            </Button>
          )}
        </div>
      </Card>

      {!hasToken ? (
        <Card className="p-8 text-center space-y-3">
          <Lock className="w-6 h-6 mx-auto text-[#111111]" />
          <h3 className="text-sm font-semibold text-[#111111]">
            Admin Authentication Required
          </h3>
          <Button variant="primary" onClick={() => setLoginOpen(true)}>
            Sign In to Continue
          </Button>
        </Card>
      ) : (
        <>
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <Select
              value={storeFilter}
              onChange={(e) =>
                setStoreFilter(e.target.value as "All" | CategoryStore)
              }
              className="w-40"
            >
              {brandOptions.map((opt) => (
                <option key={opt.value} value={opt.value === "all" ? "All" : opt.value}>
                  {opt.value === "all" ? "All Stores" : opt.label}
                </option>
              ))}
            </Select>

            <Select
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="w-36"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>

            <Button
              variant="outline"
              onClick={fetchAll}
              disabled={loading}
              className="ml-auto"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </Card>

          {/* Analytics Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-xs text-[#6B7280]">Total Revenue</div>
              <div className="text-xl font-bold text-[#111111] mt-1">
                ₹{Number(overview?.totalRevenue ?? 0).toLocaleString("en-IN")}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7280]">Total Orders</div>
              <div className="text-xl font-bold text-[#111111] mt-1">
                {Number(overview?.totalOrders ?? 0)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7280]">Customers</div>
              <div className="text-xl font-bold text-[#111111] mt-1">
                {Number(overview?.totalCustomers ?? 0)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-[#6B7280]">Avg Order Value</div>
              <div className="text-xl font-bold text-[#111111] mt-1">
                ₹{Number(overview?.averageOrderValue ?? 0).toLocaleString("en-IN")}
              </div>
            </Card>
          </div>

          {dashboard?.revenueByStorefront && dashboard.revenueByStorefront.length > 0 && (
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-[#111111] mb-3">
                Revenue by Storefront
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {dashboard.revenueByStorefront.map((item) => {
                  const opt = STOREFRONT_OPTIONS.find((o) => o.value === item.store);
                  return (
                    <div
                      key={item.store}
                      className="rounded-lg border border-[#E5E7EB] p-3 bg-[#F8F9FA]"
                    >
                      <div className="flex items-center justify-between text-xs text-[#6B7280]">
                        <span className="font-semibold text-[#111111]">
                          {opt?.label || item.store}
                        </span>
                        <span>{item.percent}%</span>
                      </div>
                      <div className="text-base font-bold text-[#111111] mt-1">
                        ₹{Number(item.revenue ?? 0).toLocaleString("en-IN")}
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {item.orders} orders
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Visitor Analytics & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#111111]">
                Website Visitor Analytics ({days}d)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                  <div className="text-[#6B7280]">Visitors</div>
                  <div className="font-bold text-sm text-[#111111] mt-0.5">
                    {Number(visitors?.totalVisitors ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                  <div className="text-[#6B7280]">Page Views</div>
                  <div className="font-bold text-sm text-[#111111] mt-0.5">
                    {Number(visitors?.pageViews ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                  <div className="text-[#6B7280]">Avg Duration</div>
                  <div className="font-bold text-sm text-[#111111] mt-0.5">
                    {visitors?.avgSessionDuration || "—"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                  <div className="text-[#6B7280]">Bounce Rate</div>
                  <div className="font-bold text-sm text-[#111111] mt-0.5">
                    {visitors?.bounceRate || "—"}
                  </div>
                </div>
              </div>
              {Array.isArray(visitors?.topPages) && visitors.topPages.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#E5E7EB] text-xs">
                  <div className="font-semibold text-[#374151]">Top Pages</div>
                  {visitors.topPages.slice(0, 4).map((tp) => (
                    <div key={tp.path} className="flex justify-between text-[#6B7280]">
                      <span className="font-mono truncate">{tp.path}</span>
                      <span className="font-semibold text-[#111111]">{tp.views}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#111111]">
                Category Revenue &amp; Top Products
              </h3>
              {Array.isArray(dashboard?.categoryBreakdown) && dashboard.categoryBreakdown.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {dashboard.categoryBreakdown.map((cat) => (
                    <div key={cat.name}>
                      <div className="flex justify-between mb-1">
                        <span className="font-medium text-[#111111]">{cat.name}</span>
                        <span className="text-[#6B7280]">
                          ₹{Number(cat.revenue || 0).toLocaleString("en-IN")} ({cat.percent}%)
                        </span>
                      </div>
                      <div className="h-2 rounded bg-[#F3F4F6] overflow-hidden">
                        <div className="h-full bg-[#ED1F24]" style={{ width: `${cat.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6B7280]">No category breakdown data for this period.</p>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Product Reviews Moderation */}
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#111111]">
                Product Reviews ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No reviews found.</p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {reviews.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-lg border border-[#E5E7EB] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">
                            {r.title || `${r.rating}★ Review`}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {r.user?.name || r.user?.email || "Customer"} •{" "}
                            {r.rating}/5★
                          </div>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="text-xs text-[#374151]">{r.comment}</p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleModerate(r, { status: "APPROVED" })
                          }
                        >
                          <Check className="w-3 h-3 text-emerald-600" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleModerate(r, { status: "REJECTED" })
                          }
                        >
                          <X className="w-3 h-3 text-red-600" />
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            handleModerate(r, { isFeatured: !r.isFeatured })
                          }
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              r.isFeatured
                                ? "fill-amber-400 text-amber-500"
                                : ""
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteReview(r.id)}
                          className="ml-auto text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Contact Inquiries */}
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#111111]">
                Contact Inquiries ({contacts.length})
              </h3>
              {contacts.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No inquiries found.</p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg border border-[#E5E7EB] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">
                            {c.subject}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {c.name} ({c.email}) {c.store ? `• ${c.store}` : ""}
                          </div>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="text-xs text-[#374151]">{c.message}</p>
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleResolveInquiry(c)}
                        >
                          {c.status === "RESOLVED"
                            ? "Reopen"
                            : "Mark Resolved"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(session: AdminLoginResponse) => {
          setHasToken(true);
          setAdminUser(session.user);
          notify(`Signed in as ${session.user?.name || session.user?.email}`);
        }}
      />
    </div>
  );
}
