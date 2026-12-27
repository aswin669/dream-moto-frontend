"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Trash2, Zap, Tag } from "lucide-react";
import {
  listAdminFlashSales,
  createAdminFlashSale,
  updateAdminFlashSale,
  deleteAdminFlashSale,
  listAdminDeals,
  createAdminDeal,
  updateAdminDeal,
  deleteAdminDeal,
  type FlashSale,
  type LimitedDeal,
} from "@/lib/marketingApi";
import { useConfirm } from "@/components/admin/useConfirm";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { listProducts } from "@/lib/productsApi";
import { storefrontLabel, type CategoryStore } from "@/types/category";
import type { Product } from "@/types/product";

/** A time `ms` from now, as a datetime-local field wants it: in local time. */
function localTimeFromNow(ms = 0): string {
  const t = Date.now() + ms;
  return new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function AdminFlashSalesPage() {
  // Sales and deals belong to one storefront: follow the global brand when
  // one is picked, otherwise let the admin choose here.
  const { storeQuery, brandOptions } = useAdminBrand();
  const storeChoices = brandOptions.filter(
    (o): o is { value: CategoryStore; label: string } => o.value !== "all"
  );
  const [activeStore, setActiveStore] = useState<CategoryStore>("dream-moto");
  useEffect(() => {
    if (storeQuery) setActiveStore(storeQuery);
    else if (storeChoices.length > 0 && !storeChoices.some((o) => o.value === activeStore)) {
      setActiveStore(storeChoices[0].value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeQuery, brandOptions]);

  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [deals, setDeals] = useState<LimitedDeal[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const { ask, dialog } = useConfirm();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Flash Sale form
  const [fsName, setFsName] = useState("Weekend Lightning Sale");
  const [fsDiscount, setFsDiscount] = useState("25");
  const [fsStart, setFsStart] = useState(() => localTimeFromNow());
  const [fsEnd, setFsEnd] = useState(() => localTimeFromNow(86400000 * 3));
  const [fsProductIds, setFsProductIds] = useState<string[]>([]);
  const [fsActive, setFsActive] = useState(true);
  const [fsSubmitting, setFsSubmitting] = useState(false);

  // Create Limited Deal form
  const [dealProductId, setDealProductId] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [dealOriginalPrice, setDealOriginalPrice] = useState("");
  const [dealEnd, setDealEnd] = useState(() => localTimeFromNow(86400000 * 2));
  const [dealSubmitting, setDealSubmitting] = useState(false);

  // Only the newest load may fill the page: a slow answer for the previous
  // store must not replace this store's lists.
  const loadSeq = useRef(0);
  const loadAll = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const [salesRes, dealsRes, prodsRes, namesRes] = await Promise.all([
        listAdminFlashSales(storeQuery),
        listAdminDeals(storeQuery),
        listProducts({ store: activeStore, limit: 100 }),
        // The lists can name products of every store.
        storeQuery ? null : listProducts({ limit: 100 }),
      ]);
      if (seq !== loadSeq.current) return;
      setFlashSales(salesRes);
      setDeals(dealsRes);
      setProducts(prodsRes.data || []);
      setNames(new Map([...(namesRes?.data ?? []), ...(prodsRes.data ?? [])].map((p) => [p.id, p.name])));
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(err instanceof Error ? err.message : "Failed to load flash sales & deals");
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [activeStore, storeQuery]);

  // Another store: nothing listed or picked for the last one may stay.
  useEffect(() => {
    setFlashSales([]);
    setDeals([]);
    setProducts([]);
    setFsProductIds([]);
    setNotice(null);
    loadAll();
  }, [loadAll]);

  const pickDealProduct = (product: Product | undefined) => {
    setDealProductId(product?.id ?? "");
    setDealOriginalPrice(product ? String(product.price) : "");
    setDealPrice(product ? String(Math.max(1, Math.round(product.price * 0.8))) : "");
  };

  // Keep the deal on a product this store sells.
  useEffect(() => {
    if (!products.some((p) => p.id === dealProductId)) pickDealProduct(products[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const handleToggleProductForFs = (id: string) => {
    setFsProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleCreateFlashSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fsProductIds.length === 0) {
      setError("Please select at least one product for the flash sale.");
      return;
    }
    if (new Date(fsEnd) <= new Date(fsStart) || new Date(fsEnd) <= new Date()) {
      setError("The flash sale's end time must be after its start time and in the future.");
      return;
    }
    setFsSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createAdminFlashSale({
        store: activeStore,
        name: fsName.trim(),
        discountPercent: Number(fsDiscount),
        productIds: fsProductIds,
        startTime: new Date(fsStart).toISOString(),
        endTime: new Date(fsEnd).toISOString(),
        isActive: fsActive,
      });
      setNotice("Flash sale created.");
      setFsProductIds([]);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create flash sale");
    } finally {
      setFsSubmitting(false);
    }
  };

  const handleToggleFlashSale = async (sale: FlashSale) => {
    setError(null);
    try {
      await updateAdminFlashSale(sale.id, { isActive: !sale.isActive });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update flash sale");
    }
  };

  const handleDeleteFlashSale = async (id: string) => {
    setError(null);
    try {
      await deleteAdminFlashSale(id);
      setNotice("Flash sale deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete flash sale");
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealProductId) {
      setError("Please select a product for the deal.");
      return;
    }
    const product = products.find((p) => p.id === dealProductId);
    if (product && Number(dealPrice) >= product.price) {
      setError(`The deal price must be lower than the current price (₹${product.price.toLocaleString("en-IN")}).`);
      return;
    }
    if (new Date(dealEnd) <= new Date()) {
      setError("The deal's end time must be in the future.");
      return;
    }
    setDealSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createAdminDeal({
        store: activeStore,
        productId: dealProductId,
        dealPrice: Number(dealPrice),
        originalPrice: Number(dealOriginalPrice),
        endTime: new Date(dealEnd).toISOString(),
      });
      setNotice("Limited-time product deal created.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create limited deal");
    } finally {
      setDealSubmitting(false);
    }
  };

  const handleToggleDeal = async (deal: LimitedDeal) => {
    setError(null);
    try {
      await updateAdminDeal(deal.id, { isActive: !(deal.isActive ?? true) });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deal");
    }
  };

  const handleDeleteDeal = async (id: string) => {
    setError(null);
    try {
      await deleteAdminDeal(id);
      setNotice("Limited deal deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deal");
    }
  };

  const getProductName = (id: string) => names.get(id) || "Product no longer listed";
  const scopeLabel = storeQuery ? storefrontLabel(storeQuery) : "All Stores";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Flash Sales &amp; Limited-Time Product Deals
          </h1>
          <p className="text-sm text-slate-500">
            {storeQuery
              ? `Sales and deals of ${storefrontLabel(storeQuery)}.`
              : "The lists show every store. A new sale or deal belongs to one store: choose it here."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">New sale for</span>
          <select
            aria-label="Store for the new sale or deal"
            value={activeStore}
            disabled={Boolean(storeQuery) || storeChoices.length < 2}
            title={storeQuery ? "Set by the brand selector in the header" : undefined}
            onChange={(e) => {
              setActiveStore(e.target.value as CategoryStore);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            {storeChoices.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {/* Forms Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Create Flash Sale */}
        <form
          onSubmit={handleCreateFlashSale}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-red-600" />
            <h2 className="text-sm font-bold text-slate-900">Create Flash Sale</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Event Name *
              </label>
              <input
                required
                value={fsName}
                onChange={(e) => setFsName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Discount (%) *
              </label>
              <input
                required
                type="number"
                min={1}
                max={95}
                value={fsDiscount}
                onChange={(e) => setFsDiscount(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Start Time *
              </label>
              <input
                required
                type="datetime-local"
                value={fsStart}
                onChange={(e) => setFsStart(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                End Time *
              </label>
              <input
                required
                type="datetime-local"
                value={fsEnd}
                onChange={(e) => setFsEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {storefrontLabel(activeStore)} Products ({fsProductIds.length} selected)
            </label>
            <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 p-2 text-xs">
              {products.length === 0 ? (
                <p className="text-slate-400">
                  {loading ? "Loading..." : `No products in ${storefrontLabel(activeStore)}.`}
                </p>
              ) : (
                products.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={fsProductIds.includes(p.id)}
                      onChange={() => handleToggleProductForFs(p.id)}
                    />
                    <span className="truncate font-medium text-slate-700">{p.name}</span>
                    <span className="ml-auto text-slate-400">₹{p.price.toLocaleString("en-IN")}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={fsActive}
              onChange={(e) => setFsActive(e.target.checked)}
            />
            Active immediately
          </label>

          <button
            type="submit"
            disabled={fsSubmitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {fsSubmitting ? "Saving..." : "Launch Flash Sale"}
          </button>
        </form>

        {/* Create Limited-Time Product Deal */}
        <form
          onSubmit={handleCreateDeal}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Create Limited-Time Product Deal
            </h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {storefrontLabel(activeStore)} Product *
            </label>
            <select
              required
              value={dealProductId}
              onChange={(e) => pickDealProduct(products.find((p) => p.id === e.target.value))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {products.length === 0 && (
                <option value="">{loading ? "Loading..." : "No products in this store"}</option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.price.toLocaleString("en-IN")})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Deal Price (₹) *
              </label>
              <input
                required
                type="number"
                min={1}
                step="any"
                value={dealPrice}
                onChange={(e) => setDealPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Original Price (₹) *
              </label>
              <input
                required
                type="number"
                min={1}
                step="any"
                value={dealOriginalPrice}
                onChange={(e) => setDealOriginalPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              End Time *
            </label>
            <input
              required
              type="datetime-local"
              value={dealEnd}
              onChange={(e) => setDealEnd(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={dealSubmitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {dealSubmitting ? "Saving..." : "Save Limited Deal"}
          </button>
        </form>
      </div>

      {/* Flash Sales Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3">
          <h3 className="text-sm font-bold text-slate-900">
            {scopeLabel} — Flash Sales ({flashSales.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="dz-stack w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Event Name</th>
                <th className="px-4 py-3 font-semibold">Store</th>
                <th className="px-4 py-3 font-semibold">Discount</th>
                <th className="px-4 py-3 font-semibold">Products</th>
                <th className="px-4 py-3 font-semibold">Window</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {flashSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No flash sales found.
                  </td>
                </tr>
              ) : (
                flashSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td data-label="Event Name" className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                    <td data-label="Store" className="px-4 py-3 text-slate-600">{storefrontLabel(s.store)}</td>
                    <td data-label="Discount" className="px-4 py-3 font-bold text-red-600">
                      {s.discountPercent}% OFF
                    </td>
                    <td data-label="Products" className="px-4 py-3 text-slate-600">
                      {(s.productIds ?? []).length === 0
                        ? "None"
                        : (s.productIds ?? []).map((id) => (
                            <div key={id} className="max-w-xs truncate">
                              {getProductName(id)}
                            </div>
                          ))}
                    </td>
                    <td data-label="Window" className="px-4 py-3 text-slate-600">
                      <div>{new Date(s.startTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</div>
                      <div className="text-slate-400">
                        to {new Date(s.endTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      </div>
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <button
                        onClick={() => handleToggleFlashSale(s)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          s.isActive && new Date(s.endTime) > new Date()
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {new Date(s.endTime) <= new Date() ? "ENDED" : s.isActive ? "ACTIVE" : "INACTIVE"}
                      </button>
                    </td>
                    <td data-label="Actions" className="px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          ask({
                            title: `Delete "${s.name}"?`,
                            description: "The products go back to their normal price. To pause the sale instead, set it to inactive.",
                            onConfirm: () => void handleDeleteFlashSale(s.id),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Limited-Time Product Deals Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3">
          <h3 className="text-sm font-bold text-slate-900">
            {scopeLabel} — Limited-Time Product Deals ({deals.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="dz-stack w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Store</th>
                <th className="px-4 py-3 font-semibold">Deal Price</th>
                <th className="px-4 py-3 font-semibold">Original Price</th>
                <th className="px-4 py-3 font-semibold">Expires</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No limited-time product deals found.
                  </td>
                </tr>
              ) : (
                deals.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td data-label="Product" className="px-4 py-3 font-semibold text-slate-900">
                      {getProductName(d.productId)}
                    </td>
                    <td data-label="Store" className="px-4 py-3 text-slate-600">{storefrontLabel(d.store)}</td>
                    <td data-label="Deal Price" className="px-4 py-3 font-bold text-emerald-600">
                      ₹{d.dealPrice.toLocaleString("en-IN")}
                    </td>
                    <td data-label="Original Price" className="px-4 py-3 text-slate-400 line-through">
                      ₹{d.originalPrice.toLocaleString("en-IN")}
                    </td>
                    <td data-label="Expires" className="px-4 py-3 text-slate-600">
                      {new Date(d.endTime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <button
                        onClick={() => handleToggleDeal(d)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          (d.isActive ?? true) && new Date(d.endTime) > new Date()
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {new Date(d.endTime) <= new Date() ? "ENDED" : (d.isActive ?? true) ? "ACTIVE" : "INACTIVE"}
                      </button>
                    </td>
                    <td data-label="Actions" className="px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          ask({
                            title: "Delete this deal?",
                            description: `${getProductName(d.productId)} goes back to its normal price.`,
                            onConfirm: () => void handleDeleteDeal(d.id),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {dialog}
    </div>
  );
}
