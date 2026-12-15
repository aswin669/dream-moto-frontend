"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  Search,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { OrderDetailDialog } from "@/components/admin/OrderDetailDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  type AdminLoginResponse,
  type AdminUser,
} from "@/lib/adminAuth";
import { exportAdminOrdersCsv, listAdminOrders, saveBlob } from "@/lib/adminOrdersApi";
import { ApiError } from "@/lib/apiError";
import { STOREFRONT_OPTIONS, type CategoryStore } from "@/types/category";
import type { Order } from "@/types/order";
import type { ProductListMeta } from "@/types/product";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "PARTIALLY_REFUNDED", "REFUNDED"];

const label = (s: string) => s.replace(/_/g, " ");

export default function AdminOrdersPage() {
  const { notify } = useAffiliateStore();
  const { selectedBrand, brandOptions } = useAdminBrand();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<ProductListMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exporting, setExporting] = useState(false);

  const [openOrderId, setOpenOrderId] = useState<string | null>(null);

  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
    setPage(1);
  }, [selectedBrand]);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
    if (!token) setLoading(false);
  }, []);

  const handleAuthFailure = useCallback(() => {
    clearAdminSession();
    setHasToken(false);
    setAdminUser(null);
    setLoginOpen(true);
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await listAdminOrders({
        store: storeFilter === "All" ? undefined : storeFilter,
        orderStatus: statusFilter === "All" ? undefined : statusFilter,
        paymentStatus: paymentFilter === "All" ? undefined : paymentFilter,
        search: search || undefined,
        page,
        limit: 20,
      });
      setOrders(res.data);
      setMeta(res.meta);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleAuthFailure();
        setError("Your admin session expired. Please sign in again.");
      } else {
        // 403 here means "not allowed for this storefront", not "signed out".
        setError(err instanceof Error ? err.message : "Failed to load orders.");
      }
    } finally {
      setLoading(false);
    }
  }, [storeFilter, statusFilter, paymentFilter, search, page, handleAuthFailure]);

  useEffect(() => {
    if (hasToken) fetchOrders();
  }, [hasToken, fetchOrders]);

  const handleLoginSuccess = (session: AdminLoginResponse) => {
    setHasToken(true);
    setAdminUser(session.user);
    setError(null);
    notify(`Signed in as ${session.user?.name || session.user?.email}`);
  };

  const handleSignOut = () => {
    clearAdminSession();
    setHasToken(false);
    setAdminUser(null);
    setOrders([]);
    notify("Signed out of admin session.");
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await exportAdminOrdersCsv({
        store: storeFilter === "All" ? undefined : storeFilter,
        orderStatus: statusFilter === "All" ? undefined : statusFilter,
        paymentStatus: paymentFilter === "All" ? undefined : paymentFilter,
        from: exportFrom || undefined,
        to: exportTo || undefined,
      });
      saveBlob(blob, filename || "orders.csv");
      notify("Exported orders CSV.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to export CSV.", "error");
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnDef<Order>[] = [
    {
      key: "orderNumber",
      header: "Order",
      sortable: true,
      sortValue: (row) => row.orderNumber,
      render: (row) => (
        <div>
          <div className="font-semibold text-[#111111] font-mono">{row.orderNumber}</div>
          <div className="text-[11px] text-[#6B7280]">
            {row.createdAt
              ? new Date(row.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : ""}
            {row.invoiceNumber ? ` · ${row.invoiceNumber}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "store",
      header: "Storefront",
      render: (row) => {
        const opt = STOREFRONT_OPTIONS.find((o) => o.value === row.store);
        const badgeCls =
          row.store === "dream-moto"
            ? "bg-[#111111] text-white"
            : row.store === "d-zone"
              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
              : "bg-amber-50 text-amber-800 border border-amber-200";
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${badgeCls}`}
          >
            {opt?.label || row.store}
          </span>
        );
      },
    },
    {
      key: "customerName",
      header: "Customer",
      render: (row) => (
        <div>
          <div className="text-sm font-medium text-[#111111]">{row.customerName || "—"}</div>
          <div className="text-xs text-[#6B7280]">
            {row.customerEmail || row.customerPhone || ""}
          </div>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortable: true,
      sortValue: (row) => row.total,
      render: (row) => (
        <span className="font-semibold text-[#111111]">
          ₹{Number(row.total).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "paymentStatus",
      header: "Payment",
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium text-[#111111]">{label(row.paymentStatus)}</div>
          <div className="text-[#6B7280]">{row.paymentMethod}</div>
        </div>
      ),
    },
    {
      key: "orderStatus",
      header: "Status",
      render: (row) => <StatusBadge status={row.orderStatus} />,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="outline" onClick={() => setOpenOrderId(row.id)}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Orders &amp; Fulfillment
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            One order list for{" "}
            <span className="font-medium text-[#111111]">D-Zone</span>,{" "}
            <span className="font-medium text-[#111111]">Dream Moto</span> and{" "}
            <span className="font-medium text-[#111111]">Decore Dreams</span>: fulfil,
            invoice and refund from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasToken ? (
            <>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs text-[#4B5563]">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{adminUser?.email || "Admin authenticated"}</span>
              </div>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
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
          <div className="w-11 h-11 rounded-full bg-[#F3F4F6] flex items-center justify-center mx-auto text-[#111111]">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-[#111111]">Admin Authentication Required</h3>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Sign in with your D-Zone ADMIN account to view and manage orders.
          </p>
          <div className="pt-1">
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              Sign In to Continue
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={storeFilter}
                onChange={(e) => {
                  setStoreFilter(e.target.value as "All" | CategoryStore);
                  setPage(1);
                }}
                className="w-40"
              >
                {brandOptions.map((opt) => (
                  <option key={opt.value} value={opt.value === "all" ? "All" : opt.value}>
                    {opt.value === "all" ? "All Stores" : opt.label}
                  </option>
                ))}
              </Select>

              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-44"
              >
                <option value="All">All order statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </Select>

              <Select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="w-48"
              >
                <option value="All">All payment statuses</option>
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </Select>

              <form
                className="flex items-center gap-2 flex-1 min-w-56"
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchDraft.trim());
                  setPage(1);
                }}
              >
                <Input
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Order no., checkout ID, customer name or email"
                />
                <Button type="submit">
                  <Search className="w-4 h-4" />
                </Button>
              </form>

              <Button variant="outline" onClick={fetchOrders} disabled={loading}>
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F3F4F6] text-xs text-[#374151]">
              <span className="font-medium">Export CSV</span>
              <span className="text-[#6B7280]">(uses the filters above)</span>
              <label className="flex items-center gap-1 ml-auto">
                From
                <Input type="date" value={exportFrom} onChange={(e) => setExportFrom(e.target.value)} className="w-40" />
              </label>
              <label className="flex items-center gap-1">
                To
                <Input type="date" value={exportTo} onChange={(e) => setExportTo(e.target.value)} className="w-40" />
              </label>
              <Button variant="outline" onClick={handleExportCsv} disabled={exporting}>
                <Download className="w-4 h-4" />
                {exporting ? "Exporting…" : "Download"}
              </Button>
            </div>
          </Card>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={fetchOrders}>
                Retry
              </Button>
            </div>
          )}

          <DataTable
            data={orders}
            columns={columns}
            rowKey={(row) => row.id}
            pageSize={20}
            loading={loading}
            emptyTitle="No orders found"
            emptyDescription="Orders placed on D-Zone, Dream Moto or Decore Dreams appear here."
          />

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} orders)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= meta.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <OrderDetailDialog
        orderId={openOrderId}
        onClose={() => setOpenOrderId(null)}
        onChanged={fetchOrders}
        notify={notify}
      />
    </div>
  );
}
