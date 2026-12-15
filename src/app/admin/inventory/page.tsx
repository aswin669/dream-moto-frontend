"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Lock, LogOut, RefreshCw, Save } from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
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
import { CategoryApiError } from "@/lib/categoriesApi";
import {
  listLowStockInventory,
  updateProductStock,
} from "@/lib/productsApi";
import { STOREFRONT_OPTIONS, type CategoryStore } from "@/types/category";
import type { LowStockItem } from "@/types/product";

export default function AdminInventoryPage() {
  const { notify } = useAffiliateStore();
  const { selectedBrand, brandOptions } = useAdminBrand();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [items, setItems] = useState<LowStockItem[]>([]);
  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const [threshold, setThreshold] = useState("5");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftStocks, setDraftStocks] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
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

  const fetchLowStock = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await listLowStockInventory({
        store: storeFilter === "All" ? undefined : storeFilter,
        threshold: Math.max(1, Number(threshold) || 5),
      });
      setItems(result.data);
      const nextDrafts: Record<string, string> = {};
      for (const item of result.data) {
        const key = `${item.productId}:${item.variantId || "base"}`;
        nextDrafts[key] = String(item.stock);
      }
      setDraftStocks(nextDrafts);
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
        setError("Your admin session expired. Please sign in again.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load low-stock inventory."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [storeFilter, threshold, handleAuthFailure]);

  useEffect(() => {
    if (hasToken) {
      fetchLowStock();
    }
  }, [hasToken, fetchLowStock]);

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
    setItems([]);
    notify("Signed out of admin session.");
  };

  const handleRestock = async (item: LowStockItem) => {
    const key = `${item.productId}:${item.variantId || "base"}`;
    const nextStock = Math.max(0, Number(draftStocks[key]) || 0);
    setSavingKey(key);
    try {
      await updateProductStock(item.productId, {
        ...(item.variantId ? { variantId: item.variantId } : {}),
        stock: nextStock,
      });
      notify(`Updated stock for ${item.productName} to ${nextStock}.`);
      fetchLowStock();
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      notify(
        err instanceof Error ? err.message : "Failed to update stock.",
        "error"
      );
    } finally {
      setSavingKey(null);
    }
  };

  const columns: ColumnDef<LowStockItem>[] = [
    {
      key: "productName",
      header: "Product",
      sortable: true,
      sortValue: (row) => row.productName,
      render: (row) => (
        <div>
          <div className="font-semibold text-[#111111]">
            {row.productName}
          </div>
          <div className="text-xs text-[#6B7280] font-mono">{row.sku}</div>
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
      key: "variant",
      header: "Variant",
      render: (row) =>
        row.variantId ? (
          <div>
            <div className="text-xs font-medium text-[#111111]">
              {row.size || "—"} / {row.color || "—"}
            </div>
            <div className="text-[11px] text-[#6B7280] font-mono">
              {row.variantSku}
            </div>
          </div>
        ) : (
          <span className="text-xs text-[#6B7280]">Base Product</span>
        ),
    },
    {
      key: "stock",
      header: "Current Stock",
      align: "right",
      sortable: true,
      sortValue: (row) => row.stock,
      render: (row) => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
          <AlertTriangle className="w-3 h-3" />
          {row.stock}
        </span>
      ),
    },
    {
      key: "restock",
      header: "Adjust Stock",
      align: "right",
      render: (row) => {
        const key = `${itemKey(row)}`;
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <Input
              type="number"
              min={0}
              className="w-20 h-8 text-xs"
              value={draftStocks[key] ?? String(row.stock)}
              onChange={(e) =>
                setDraftStocks((prev) => ({ ...prev, [key]: e.target.value }))
              }
            />
            <Button
              size="sm"
              variant="primary"
              disabled={savingKey === key}
              onClick={() => handleRestock(row)}
            >
              <Save className="w-3.5 h-3.5" />
              {savingKey === key ? "..." : "Save"}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">
            Low-Stock Inventory Alerts
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            Monitor and restock low-inventory products and variants across{" "}
            <span className="font-medium text-[#111111]">D-Zone</span>,{" "}
            <span className="font-medium text-[#111111]">Dream Moto</span>, and{" "}
            <span className="font-medium text-[#111111]">Decore Dreams</span>.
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
          <h3 className="text-sm font-semibold text-[#111111]">
            Admin Authentication Required
          </h3>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Sign in with your D-Zone ADMIN credentials to view low-stock alerts
            and adjust variant inventory.
          </p>
          <div className="pt-1">
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              Sign In to Continue
            </Button>
          </div>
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

            <div className="flex items-center gap-2 text-xs text-[#374151]">
              <span>Threshold ≤</span>
              <Input
                type="number"
                min={1}
                className="w-20"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
              />
            </div>

            <Button
              variant="outline"
              onClick={fetchLowStock}
              disabled={loading}
              className="ml-auto"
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
              <Button size="sm" variant="outline" onClick={fetchLowStock}>
                Retry
              </Button>
            </div>
          )}

          <DataTable
            data={items}
            columns={columns}
            rowKey={itemKey}
            loading={loading}
            emptyTitle="No low-stock items"
            emptyDescription="All products and variants are above your stock threshold."
          />
        </>
      )}

      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </div>
  );
}

function itemKey(row: LowStockItem): string {
  return `${row.productId}:${row.variantId || "base"}`;
}
