"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Lock,
  LogOut,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { CategoryFormDialog } from "@/components/admin/CategoryFormDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import {
  Button,
  Card,
  Dialog,
  Input,
  Select,
} from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  type AdminLoginResponse,
  type AdminUser,
} from "@/lib/adminAuth";
import {
  CategoryApiError,
  deleteCategory,
  getCategoryById,
  listCategories,
  updateCategoryStatus,
} from "@/lib/categoriesApi";
import type {
  Category,
  CategoryStatus,
  CategoryStore,
} from "@/types/category";

export default function AdminCategoriesPage() {
  const { notify } = useAffiliateStore();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | CategoryStatus>("All");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
    if (!token) {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleAuthFailure = useCallback(() => {
    clearAdminSession();
    setHasToken(false);
    setAdminUser(null);
    setLoginOpen(true);
  }, []);

  const fetchCategories = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await listCategories({
        store: storeFilter === "All" ? undefined : storeFilter,
        status: statusFilter === "All" ? undefined : statusFilter,
        search: debouncedSearch || undefined,
      });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
        setError("Your admin session expired. Please sign in again.");
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to load categories."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [storeFilter, statusFilter, debouncedSearch, handleAuthFailure]);

  useEffect(() => {
    if (hasToken) {
      fetchCategories();
    }
  }, [hasToken, fetchCategories]);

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
    setCategories([]);
    notify("Signed out of admin session.");
  };

  const handleEditClick = async (row: Category) => {
    try {
      const fresh = await getCategoryById(row.id);
      setEditing(fresh);
    } catch {
      setEditing(row);
    }
    setFormOpen(true);
  };

  const handleToggleStatus = async (row: Category) => {
    const nextStatus: CategoryStatus =
      row.status === "Active" ? "Inactive" : "Active";
    setTogglingId(row.id);
    try {
      const updated = await updateCategoryStatus(row.id, nextStatus);
      setCategories((prev) =>
        prev.map((c) => (c.id === row.id ? { ...c, ...updated } : c))
      );
      notify(`${row.name} marked as ${nextStatus}.`);
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      notify(
        err instanceof Error ? err.message : "Failed to update status.",
        "error"
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteCategory(deleting.id);
      setCategories((prev) => prev.filter((c) => c.id !== deleting.id));
      notify(`Deleted category "${deleting.name}".`);
      setDeleting(null);
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      notify(
        err instanceof Error ? err.message : "Failed to delete category.",
        "error"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns: ColumnDef<Category>[] = [
    {
      key: "name",
      header: "Category",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          {row.image ? (
            <img
              src={row.image}
              alt={row.name}
              className="w-9 h-9 rounded-lg object-cover border border-[#E5E7EB] shrink-0 bg-[#F3F4F6]"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-center text-base shrink-0">
              {row.icon || "◒"}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-[#111111] truncate">
              {row.name}
            </div>
            <div className="text-xs text-[#6B7280] font-mono truncate">
              /{row.slug}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "store",
      header: "Store",
      sortable: true,
      sortValue: (row) => row.store,
      render: (row) => (
        <span
          className={
            row.store === "dream-moto"
              ? "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#111111] text-white"
              : "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
          }
        >
          {row.store}
        </span>
      ),
    },
    {
      key: "subcategories",
      header: "Subcategories",
      render: (row) => {
        const subs = Array.isArray(row.subcategories) ? row.subcategories : [];
        if (subs.length === 0) {
          return <span className="text-xs text-[#9CA3AF]">—</span>;
        }
        const visible = subs.slice(0, 3);
        const extra = subs.length - visible.length;
        return (
          <div className="flex flex-wrap gap-1 max-w-[240px]">
            {visible.map((sub) => (
              <span
                key={sub}
                className="px-2 py-0.5 rounded-md text-[11px] bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]"
              >
                {sub}
              </span>
            ))}
            {extra > 0 && (
              <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#F3F4F6] text-[#6B7280]">
                +{extra}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "productCount",
      header: "Products",
      align: "right",
      sortable: true,
      sortValue: (row) => row.productCount ?? 0,
      render: (row) => (
        <span className="font-medium text-[#111111]">
          {row.productCount ?? 0}
        </span>
      ),
    },
    {
      key: "sortOrder",
      header: "Order",
      align: "right",
      sortable: true,
      sortValue: (row) => row.sortOrder ?? 0,
      render: (row) => (
        <span className="text-xs font-mono text-[#6B7280]">
          {row.sortOrder ?? 0}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (row) => row.status,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            title="Edit category"
            onClick={() => handleEditClick(row)}
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title={
              row.status === "Active" ? "Set Inactive" : "Set Active"
            }
            disabled={togglingId === row.id}
            onClick={() => handleToggleStatus(row)}
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Delete category"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={() => setDeleting(row)}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header / Auth Bar */}
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Store Categories
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            Manage categories, subcategories, sort order, and visibility for{" "}
            <span className="font-medium text-[#111111]">dream-moto</span> and{" "}
            <span className="font-medium text-[#111111]">dream-decore</span>.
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
              <Button
                variant="primary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Category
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
          <h3 className="text-sm font-semibold text-[#111111]">
            Admin Authentication Required
          </h3>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Sign in with your D-Zone ADMIN credentials to view, create, edit,
            and manage categories.
          </p>
          <div className="pt-1">
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              Sign In to Continue
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Filters */}
          <Card className="p-4">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="search"
                  placeholder="Search categories by name or slug..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={storeFilter}
                  onChange={(e) =>
                    setStoreFilter(e.target.value as "All" | CategoryStore)
                  }
                  className="w-40"
                >
                  <option value="All">All Stores</option>
                  <option value="dream-moto">dream-moto</option>
                  <option value="dream-decore">dream-decore</option>
                </Select>

                <Select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "All" | CategoryStatus)
                  }
                  className="w-36"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </Select>

                <Button
                  variant="outline"
                  onClick={fetchCategories}
                  disabled={loading}
                  title="Refresh categories"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
              </div>
            </div>
          </Card>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={fetchCategories}>
                Retry
              </Button>
            </div>
          )}

          {/* Table */}
          <DataTable
            data={categories}
            columns={columns}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No categories found"
            emptyDescription="Create a new category or adjust your store, status, or search filters."
          />
        </>
      )}

      {/* Dialogs */}
      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <CategoryFormDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        editing={editing}
        defaultStore={storeFilter === "All" ? "dream-moto" : storeFilter}
        onAuthError={handleAuthFailure}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            setCategories((prev) =>
              prev.map((c) => (c.id === saved.id ? saved : c))
            );
            notify(`Updated category "${saved.name}".`);
          } else {
            fetchCategories();
            notify(`Created category "${saved.name}".`);
          }
        }}
      />

      <Dialog
        open={Boolean(deleting)}
        onClose={() => !deleteLoading && setDeleting(null)}
        title="Delete Category"
        description="This action cannot be undone."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#374151]">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[#111111]">
              {deleting?.name}
            </span>{" "}
            ({deleting?.store})?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={deleteLoading}
            >
              {deleteLoading ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
