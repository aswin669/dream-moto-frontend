"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import {
  Button,
  Card,
  Dialog,
  Input,
  Select,
  Textarea,
} from "@/components/admin/ui/primitives";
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
  getAdminCustomer,
  listAdminCustomers,
  updateAdminCustomer,
  type AdminCustomer,
} from "@/lib/adminCustomersApi";
import { ApiError } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";
import type { ProductListMeta } from "@/types/product";

export default function AdminCustomersPage() {
  const { notify } = useAffiliateStore();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [meta, setMeta] = useState<ProductListMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const { selectedBrand, brandOptions } = useAdminBrand();
  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
    setPage(1);
  }, [selectedBrand]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<AdminCustomer | null>(null);
  const [editStatus, setEditStatus] = useState("ACTIVE");
  const [editTag, setEditTag] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);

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

  const fetchCustomers = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await listAdminCustomers({
        store: storeFilter === "All" ? undefined : storeFilter,
        status: statusFilter === "All" ? undefined : statusFilter,
        page,
        limit: 20,
      });
      setCustomers(res.data);
      setMeta(res.meta);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 401
      ) {
        handleAuthFailure();
        setError("Your admin session expired. Please sign in again.");
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to load customers."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [storeFilter, statusFilter, page, handleAuthFailure]);

  useEffect(() => {
    if (hasToken) fetchCustomers();
  }, [hasToken, fetchCustomers]);

  const openCustomerModal = async (row: AdminCustomer) => {
    let target = row;
    try {
      target = await getAdminCustomer(row.id);
    } catch {
      /* fallback to row */
    }
    setEditing(target);
    setEditStatus(target.status || "ACTIVE");
    setEditTag(target.tag || "");
    setEditNotes(target.notes || "");
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const updated = await updateAdminCustomer(editing.id, {
        status: editStatus,
        tag: editTag.trim() || undefined,
        notes: editNotes.trim() || undefined,
      });
      setCustomers((prev) =>
        prev.map((c) => (c.id === editing.id ? { ...c, ...updated } : c))
      );
      notify(`Updated customer ${editing.name}.`);
      setEditing(null);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update customer.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<AdminCustomer>[] = [
    {
      key: "name",
      header: "Customer",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <div className="font-semibold text-[#111111]">{row.name}</div>
          <div className="text-xs text-[#6B7280]">{row.email}</div>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => (
        <span className="text-xs text-[#374151]">{row.phone || "—"}</span>
      ),
    },
    {
      key: "tag",
      header: "Tag",
      render: (row) =>
        row.tag ? (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F6] text-[#111111] border border-[#E5E7EB]">
            {row.tag}
          </span>
        ) : (
          <span className="text-xs text-[#9CA3AF]">—</span>
        ),
    },
    {
      key: "ordersCount",
      header: "Orders",
      align: "right",
      render: (row) => (
        <span className="font-medium text-[#111111]">
          {row.ordersCount ?? 0}
        </span>
      ),
    },
    {
      key: "totalSpent",
      header: "Total Spent",
      align: "right",
      render: (row) => (
        <span className="font-semibold text-[#111111]">
          ₹{Number(row.totalSpent ?? 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => openCustomerModal(row)}
        >
          <Eye className="w-3.5 h-3.5" />
          View / Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Customers Directory
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            View D2C buyers, tags, order totals, and CRM notes across stores.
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
                  setCustomers([]);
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
              onChange={(e) => {
                setStoreFilter(e.target.value as "All" | CategoryStore);
                setPage(1);
              }}
              className="w-full sm:w-40"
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
              className="w-full sm:w-36"
            >
              <option value="All">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="BLOCKED">BLOCKED</option>
            </Select>

            <Button
              variant="outline"
              onClick={fetchCustomers}
              disabled={loading}
              className="w-full sm:w-auto sm:ml-auto"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </Card>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={fetchCustomers}>
                Retry
              </Button>
            </div>
          )}

          <DataTable
            data={customers}
            columns={columns}
            rowKey={(row) => row.id}
            pageSize={20}
            loading={loading}
            emptyTitle="No customers found"
            emptyDescription="Registered customers will appear here."
          />

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} customers)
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
        onSuccess={(session: AdminLoginResponse) => {
          setHasToken(true);
          setAdminUser(session.user);
          notify(`Signed in as ${session.user?.name || session.user?.email}`);
        }}
      />

      <Dialog
        open={Boolean(editing)}
        onClose={() => !saving && setEditing(null)}
        title="Customer Details"
        description={editing ? `${editing.name} (${editing.email})` : ""}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Status
            </label>
            <Select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="BLOCKED">BLOCKED</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Tag
            </label>
            <Input
              placeholder="VIP Rider"
              value={editTag}
              onChange={(e) => setEditTag(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              CRM Notes
            </label>
            <Textarea
              rows={3}
              placeholder="Frequent touring gear buyer"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
