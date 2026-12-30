"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Lock,
  LogOut,
  PackagePlus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { Button, Card, Dialog, Input, Select } from "@/components/admin/ui/primitives";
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
  adjustStock,
  listMovements,
  listStock,
  listStockMismatches,
  reconcileProduct,
  type InventoryMovement,
  type InventoryReason,
  type StockMismatch,
  type StockRow,
} from "@/lib/adminInventoryApi";
import { ApiError } from "@/lib/apiError";
import { STOREFRONT_OPTIONS, type CategoryStore } from "@/types/category";
import type { ProductListMeta } from "@/types/product";

type Tab = "stock" | "ledger" | "reconcile";

const REASON_LABELS: Record<InventoryReason, string> = {
  ORDER: "Order",
  ORDER_CANCEL: "Order cancelled",
  ADMIN_ADJUST: "Adjustment",
  REFUND_RESTOCK: "Refund restock",
  IMPORT: "Import",
};

const EMPTY_META: ProductListMeta = { page: 1, limit: 25, total: 0, totalPages: 1 };

function StoreBadges({ stores }: { stores: CategoryStore[] }) {
  if (stores.length === 0) {
    return <span className="text-[11px] text-[#9CA3AF]">No storefront</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {stores.map((s) => (
        <span
          key={s}
          className="px-1.5 py-0.5 rounded-full text-[10px] font-medium border border-[#E5E7EB] bg-[#F8F9FA] text-[#374151]"
        >
          {STOREFRONT_OPTIONS.find((o) => o.value === s)?.label || s}
        </span>
      ))}
    </div>
  );
}

function Pager({
  meta,
  loading,
  onPage,
}: {
  meta: ProductListMeta;
  loading: boolean;
  onPage: (page: number) => void;
}) {
  if (meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between text-xs text-[#6B7280] px-1">
      <span>
        Page {meta.page} of {meta.totalPages} ({meta.total})
      </span>
      <div className="flex gap-2">
        <Button size="sm" disabled={meta.page <= 1 || loading} onClick={() => onPage(meta.page - 1)}>
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </Button>
        <Button
          size="sm"
          disabled={meta.page >= meta.totalPages || loading}
          onClick={() => onPage(meta.page + 1)}
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default function AdminInventoryPage() {
  const { notify } = useAffiliateStore();
  const { selectedBrand, brandOptions, can } = useAdminBrand();
  const canAdjust = can("inventory.adjust");

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("stock");
  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const store = storeFilter === "All" ? undefined : storeFilter;

  // stock tab
  const [rows, setRows] = useState<StockRow[]>([]);
  const [stockMeta, setStockMeta] = useState<ProductListMeta>(EMPTY_META);
  const [stockPage, setStockPage] = useState(1);
  const [level, setLevel] = useState<"all" | "low" | "out">("low");
  const [threshold, setThreshold] = useState("5");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");

  // ledger tab
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [ledgerMeta, setLedgerMeta] = useState<ProductListMeta>(EMPTY_META);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [reason, setReason] = useState<"" | InventoryReason>("");
  const [ledgerProduct, setLedgerProduct] = useState<{ id: string; name: string } | null>(null);

  // reconcile tab
  const [mismatches, setMismatches] = useState<StockMismatch[]>([]);
  const [fixing, setFixing] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // adjust dialog
  const [adjusting, setAdjusting] = useState<StockRow | null>(null);
  const [adjVariant, setAdjVariant] = useState("");
  const [adjMode, setAdjMode] = useState<"add" | "remove">("add");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");
  const [adjSaving, setAdjSaving] = useState(false);

  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
    setStockPage(1);
    setLedgerPage(1);
  }, [selectedBrand]);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
    if (!token) setLoading(false);
  }, []);

  const handleError = useCallback((err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.status === 401) {
      clearAdminSession();
      setHasToken(false);
      setAdminUser(null);
      setLoginOpen(true);
      setError("Your admin session expired. Please sign in again.");
      return;
    }
    setError(err instanceof Error ? err.message : fallback);
  }, []);

  const load = useCallback(async () => {
    if (!getAdminToken()) return;
    setLoading(true);
    setError(null);
    try {
      if (tab === "stock") {
        const res = await listStock({
          store,
          search: search || undefined,
          level,
          threshold: Math.max(0, Number(threshold) || 0),
          page: stockPage,
          limit: 25,
        });
        setRows(res.data);
        setStockMeta(res.meta);
      } else if (tab === "ledger") {
        const res = await listMovements({
          store,
          productId: ledgerProduct?.id,
          reason: reason || undefined,
          page: ledgerPage,
          limit: 50,
        });
        setMovements(res.data);
        setLedgerMeta(res.meta);
      } else {
        setMismatches(await listStockMismatches(store));
      }
    } catch (err) {
      handleError(err, "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  }, [tab, store, search, level, threshold, stockPage, ledgerProduct, reason, ledgerPage, handleError]);

  useEffect(() => {
    if (hasToken) load();
  }, [hasToken, load]);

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
    setRows([]);
    notify("Signed out of admin session.");
  };

  const openAdjust = (row: StockRow) => {
    setAdjusting(row);
    setAdjVariant(row.variants[0]?.id ?? "");
    setAdjMode("add");
    setAdjQty("1");
    setAdjNote("");
  };

  const adjCurrent = adjusting
    ? adjusting.variants.length
      ? adjusting.variants.find((v) => v.id === adjVariant)?.stock ?? 0
      : adjusting.stock
    : 0;
  const adjDelta = (adjMode === "add" ? 1 : -1) * Math.max(0, Math.floor(Number(adjQty) || 0));

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting || adjDelta === 0) return;
    setAdjSaving(true);
    try {
      const res = await adjustStock({
        productId: adjusting.productId,
        variantId: adjusting.variants.length ? adjVariant : null,
        delta: adjDelta,
        note: adjNote.trim(),
      });
      notify(`${adjusting.name}: stock is now ${res.stock}.`);
      setAdjusting(null);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Adjustment failed.", "error");
    } finally {
      setAdjSaving(false);
    }
  };

  const fix = async (m: StockMismatch) => {
    setFixing(m.productId);
    try {
      const res = await reconcileProduct(m.productId);
      notify(`${m.name}: stock reset from ${res.before} to ${res.after}.`);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Reconcile failed.", "error");
    } finally {
      setFixing(null);
    }
  };

  const showHistory = (row: StockRow) => {
    setLedgerProduct({ id: row.productId, name: row.name });
    setLedgerPage(1);
    setTab("ledger");
  };

  const variantLabel = (m: InventoryMovement) => {
    if (!m.variantId) return null;
    for (const r of rows) {
      const v = r.variants.find((x) => x.id === m.variantId);
      if (v) return [v.size, v.color].filter(Boolean).join(" / ") || v.sku;
    }
    return "variant";
  };

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#111111]">Inventory</h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            One shared stock figure per product, whichever storefronts it is sold on. Every change is
            recorded in the ledger.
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
          <div className="pt-1">
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              Sign In to Continue
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-2 flex flex-wrap items-center gap-1">
            {(
              [
                ["stock", "Stock levels"],
                ["ledger", "Ledger"],
                ["reconcile", "Reconcile"],
              ] as Array<[Tab, string]>
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 h-8 rounded-lg text-sm font-medium transition cursor-pointer ${
                  tab === key ? "bg-[#111111] text-white" : "text-[#4B5563] hover:bg-[#F3F4F6]"
                }`}
              >
                {text}
              </button>
            ))}
            <div className="w-full sm:w-auto sm:ml-auto flex items-center gap-2 sm:pr-1">
              <Select
                value={storeFilter}
                onChange={(e) => {
                  setStoreFilter(e.target.value as "All" | CategoryStore);
                  setStockPage(1);
                  setLedgerPage(1);
                }}
                className="w-full sm:w-40 h-8"
              >
                {brandOptions.map((opt) => (
                  <option key={opt.value} value={opt.value === "all" ? "All" : opt.value}>
                    {opt.value === "all" ? "All Stores" : opt.label}
                  </option>
                ))}
              </Select>
              <Button size="sm" aria-label="Refresh" onClick={load} disabled={loading}>
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </Card>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={load}>
                Retry
              </Button>
            </div>
          )}

          {tab === "stock" && (
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#374151]">
                <Select
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value as "all" | "low" | "out");
                    setStockPage(1);
                  }}
                  className="w-full sm:w-44"
                >
                  <option value="low">Low stock</option>
                  <option value="out">Out of stock</option>
                  <option value="all">All products</option>
                </Select>
                <label className="flex items-center gap-2 w-full sm:w-auto whitespace-nowrap">
                  Low at ≤
                  <Input
                    type="number"
                    min={0}
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="w-auto flex-1 min-w-0 sm:flex-none sm:w-20"
                  />
                </label>
                <form
                  className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-56"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearch(searchDraft.trim());
                    setStockPage(1);
                  }}
                >
                  <Input
                    value={searchDraft}
                    onChange={(e) => setSearchDraft(e.target.value)}
                    placeholder="Product name or SKU"
                  />
                  <Button type="submit" aria-label="Search">
                    <Search className="w-4 h-4" />
                  </Button>
                </form>
              </div>

              <div className="overflow-x-auto">
                <table className="dz-stack w-full text-sm">
                  <thead className="text-xs text-[#6B7280] bg-[#F8F9FA]">
                    <tr>
                      <th className="text-left px-3 py-2">Product</th>
                      <th className="text-left px-3 py-2">Storefronts</th>
                      <th className="text-left px-3 py-2">Variants</th>
                      <th className="text-right px-3 py-2">Stock</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && !loading && (
                      <tr>
                        <td colSpan={5} className="px-3 py-10 text-center text-[#6B7280]">
                          {level === "all" ? "No products match." : "Nothing is running low. 🎉"}
                        </td>
                      </tr>
                    )}
                    {rows.map((row) => (
                      <tr key={row.productId} className="border-t border-[#F3F4F6] align-top">
                        <td data-label="Product" className="px-3 py-2">
                          <div className="font-medium text-[#111111]">{row.name}</div>
                          <div className="text-[11px] font-mono text-[#6B7280]">
                            {row.sku}
                            {row.status !== "Active" ? ` · ${row.status}` : ""}
                          </div>
                        </td>
                        <td data-label="Storefronts" className="px-3 py-2">
                          <StoreBadges stores={row.stores} />
                        </td>
                        <td data-label="Variants" className="px-3 py-2 text-xs">
                          {row.variants.length === 0 ? (
                            <span className="text-[#9CA3AF]">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {row.variants.map((v) => (
                                <span
                                  key={v.id}
                                  className={`px-1.5 py-0.5 rounded border ${
                                    v.stock <= 0
                                      ? "border-red-200 bg-red-50 text-red-700"
                                      : v.stock <= Number(threshold)
                                        ? "border-amber-200 bg-amber-50 text-amber-800"
                                        : "border-[#E5E7EB] text-[#374151]"
                                  }`}
                                >
                                  {[v.size, v.color].filter(Boolean).join(" / ") || v.sku}: {v.stock}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td data-label="Stock" className="px-3 py-2 text-right">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${
                              row.out
                                ? "bg-red-50 text-red-700 border-red-200"
                                : row.low
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {(row.out || row.low) && <AlertTriangle className="w-3 h-3" />}
                            {row.stock}
                          </span>
                        </td>
                        <td data-label="" className="px-3 py-2 text-right whitespace-nowrap">
                          {canAdjust && (
                            <Button size="sm" onClick={() => openAdjust(row)}>
                              <PackagePlus className="w-3.5 h-3.5" />
                              Adjust
                            </Button>
                          )}{" "}
                          <Button size="sm" variant="ghost" aria-label="Stock history" onClick={() => showHistory(row)}>
                            <History className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager meta={stockMeta} loading={loading} onPage={setStockPage} />
            </Card>
          )}

          {tab === "ledger" && (
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Select
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value as "" | InventoryReason);
                    setLedgerPage(1);
                  }}
                  className="w-full sm:w-48"
                >
                  <option value="">All reasons</option>
                  {Object.entries(REASON_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                {ledgerProduct && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#F3F4F6] text-[#111111]">
                    {ledgerProduct.name}
                    <button
                      type="button"
                      aria-label="Show all products"
                      className="cursor-pointer text-[#6B7280] hover:text-[#111111]"
                      onClick={() => {
                        setLedgerProduct(null);
                        setLedgerPage(1);
                      }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="dz-stack w-full text-sm">
                  <thead className="text-xs text-[#6B7280] bg-[#F8F9FA]">
                    <tr>
                      <th className="text-left px-3 py-2">When</th>
                      <th className="text-left px-3 py-2">Product</th>
                      <th className="text-right px-3 py-2">Change</th>
                      <th className="text-right px-3 py-2">Balance</th>
                      <th className="text-left px-3 py-2">Reason</th>
                      <th className="text-left px-3 py-2">By / note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.length === 0 && !loading && (
                      <tr>
                        <td colSpan={6} className="px-3 py-10 text-center text-[#6B7280]">
                          No stock movements.
                        </td>
                      </tr>
                    )}
                    {movements.map((m) => (
                      <tr key={m.id} className="border-t border-[#F3F4F6]">
                        <td data-label="When" className="px-3 py-2 text-xs text-[#6B7280] whitespace-nowrap">
                          {new Date(m.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td data-label="Product" className="px-3 py-2">
                          <div className="text-[#111111]">{m.productName}</div>
                          {m.variantId && (
                            <div className="text-[11px] text-[#6B7280]">{variantLabel(m)}</div>
                          )}
                        </td>
                        <td data-label="Change"
                          className={`px-3 py-2 text-right font-semibold ${
                            m.delta > 0 ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {m.delta > 0 ? `+${m.delta}` : m.delta}
                        </td>
                        <td data-label="Balance" className="px-3 py-2 text-right">{m.balanceAfter}</td>
                        <td data-label="Reason" className="px-3 py-2 text-xs">
                          {REASON_LABELS[m.reason] ?? m.reason}
                          {m.orderNumber && (
                            <div className="font-mono text-[11px] text-[#6B7280]">{m.orderNumber}</div>
                          )}
                        </td>
                        <td data-label="By / note" className="px-3 py-2 text-xs text-[#4B5563]">
                          {[m.adminName, m.note].filter(Boolean).join(" · ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager meta={ledgerMeta} loading={loading} onPage={setLedgerPage} />
            </Card>
          )}

          {tab === "reconcile" && (
            <Card className="p-4 space-y-3">
              <p className="text-xs text-[#6B7280]">
                For products with variants, the product total must equal the sum of its variants.
                Anything listed here drifted outside the inventory service (for example a direct
                database edit).
              </p>
              {mismatches.length === 0 && !loading ? (
                <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-3">
                  <CheckCircle2 className="w-4 h-4" />
                  Every product total matches its variants.
                </div>
              ) : (
                <table className="dz-stack w-full text-sm">
                  <thead className="text-xs text-[#6B7280] bg-[#F8F9FA]">
                    <tr>
                      <th className="text-left px-3 py-2">Product</th>
                      <th className="text-left px-3 py-2">Storefronts</th>
                      <th className="text-right px-3 py-2">Product total</th>
                      <th className="text-right px-3 py-2">Sum of variants</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {mismatches.map((m) => (
                      <tr key={m.productId} className="border-t border-[#F3F4F6]">
                        <td data-label="Product" className="px-3 py-2">
                          <div className="text-[#111111]">{m.name}</div>
                          <div className="text-[11px] font-mono text-[#6B7280]">{m.sku}</div>
                        </td>
                        <td data-label="Storefronts" className="px-3 py-2">
                          <StoreBadges stores={m.stores} />
                        </td>
                        <td data-label="Product total" className="px-3 py-2 text-right text-red-700 font-semibold">{m.productStock}</td>
                        <td data-label="Sum of variants" className="px-3 py-2 text-right">
                          {m.variantTotal}{" "}
                          <span className="text-[11px] text-[#6B7280]">({m.variantCount} variants)</span>
                        </td>
                        <td data-label="" className="px-3 py-2 text-right">
                          {canAdjust && (
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={fixing === m.productId}
                              onClick={() => fix(m)}
                            >
                              {fixing === m.productId ? "Fixing…" : `Set to ${m.variantTotal}`}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}
        </>
      )}

      <AdminLoginDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <Dialog
        open={Boolean(adjusting)}
        onClose={() => !adjSaving && setAdjusting(null)}
        title="Adjust stock"
        description={adjusting ? `${adjusting.name} (${adjusting.sku})` : ""}
        maxWidth="max-w-md"
      >
        {adjusting && (
          <form onSubmit={submitAdjust} className="space-y-4">
            {adjusting.stores.length > 1 && (
              <p className="text-xs text-[#4B5563] bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg px-3 py-2">
                This stock is shared by {adjusting.stores.length} storefronts. The change applies to all of them.
              </p>
            )}
            {adjusting.variants.length > 0 && (
              <label className="block text-xs font-medium text-[#374151]">
                Variant
                <Select value={adjVariant} onChange={(e) => setAdjVariant(e.target.value)} className="mt-1">
                  {adjusting.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {[v.size, v.color].filter(Boolean).join(" / ") || v.sku} — {v.stock} in stock
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-[#374151]">
                Change
                <Select
                  value={adjMode}
                  onChange={(e) => setAdjMode(e.target.value as "add" | "remove")}
                  className="mt-1"
                >
                  <option value="add">Add units</option>
                  <option value="remove">Remove units</option>
                </Select>
              </label>
              <label className="block text-xs font-medium text-[#374151]">
                Quantity
                <Input
                  type="number"
                  min={1}
                  required
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  className="mt-1"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-[#374151]">
              Note <span className="text-[#ED1F24]">*</span>
              <Input
                required
                minLength={3}
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                className="mt-1"
                placeholder="Supplier delivery #4411 / damaged in storage"
              />
            </label>
            <p className="text-xs text-[#4B5563]">
              {adjCurrent} → <span className="font-semibold">{adjCurrent + adjDelta}</span>
              {adjCurrent + adjDelta < 0 && (
                <span className="text-red-600"> (cannot go below zero)</span>
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <Button onClick={() => setAdjusting(null)} disabled={adjSaving}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={adjSaving || adjDelta === 0 || adjCurrent + adjDelta < 0}
              >
                {adjSaving ? "Saving…" : "Save adjustment"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
