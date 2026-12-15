"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2, Zap, Tag, Image as ImageIcon } from "lucide-react";
import {
  listAdminBanners,
  createAdminBanner,
  updateAdminBanner,
  deleteAdminBanner,
  listAdminFlashSales,
  createAdminFlashSale,
  updateAdminFlashSale,
  deleteAdminFlashSale,
  listAdminDeals,
  createAdminDeal,
  updateAdminDeal,
  deleteAdminDeal,
  type StoreBanner,
  type FlashSale,
  type LimitedDeal,
} from "@/lib/marketingApi";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { listProducts } from "@/lib/productsApi";
import { storefrontLabel, type CategoryStore } from "@/types/category";
import type { Product } from "@/types/product";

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

  const [banners, setBanners] = useState<StoreBanner[]>([]);
  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [deals, setDeals] = useState<LimitedDeal[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Banner form
  const [bannerTitle, setBannerTitle] = useState("Monsoon Gear Sale");
  const [bannerDesktopImg, setBannerDesktopImg] = useState("");
  const [bannerLinkUrl, setBannerLinkUrl] = useState("");
  const [bannerSortOrder, setBannerSortOrder] = useState("1");
  const [bannerSubmitting, setBannerSubmitting] = useState(false);

  // Create Flash Sale form
  const [fsName, setFsName] = useState("Weekend Lightning Sale");
  const [fsDiscount, setFsDiscount] = useState("25");
  const [fsStart, setFsStart] = useState(() => new Date().toISOString().slice(0, 16));
  const [fsEnd, setFsEnd] = useState(() =>
    new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 16)
  );
  const [fsProductIds, setFsProductIds] = useState<string[]>([]);
  const [fsActive, setFsActive] = useState(true);
  const [fsSubmitting, setFsSubmitting] = useState(false);

  // Create Limited Deal form
  const [dealProductId, setDealProductId] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [dealOriginalPrice, setDealOriginalPrice] = useState("");
  const [dealEnd, setDealEnd] = useState(() =>
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16)
  );
  const [dealSubmitting, setDealSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bannersRes, salesRes, dealsRes, prodsRes] = await Promise.all([
        listAdminBanners(activeStore).catch(() => []),
        listAdminFlashSales(activeStore),
        listAdminDeals(activeStore),
        listProducts({ store: activeStore, limit: 100 }),
      ]);
      setBanners(bannersRes);
      setFlashSales(salesRes);
      setDeals(dealsRes);
      const prodList = prodsRes.data || [];
      setProducts(prodList);
      if (prodList.length > 0 && !dealProductId) {
        setDealProductId(prodList[0].id);
        setDealOriginalPrice(String(prodList[0].price));
        setDealPrice(String(Math.round(prodList[0].price * 0.8)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load flash sales & deals");
    } finally {
      setLoading(false);
    }
  }, [activeStore, dealProductId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleProductForFs = (id: string) => {
    setFsProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleCreateFlashSale = async (e: React.FormEvent) => {
    e.preventDefault();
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

  const getProductName = (id: string) =>
    products.find((p) => p.id === id)?.name || id;

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createAdminBanner({
        store: activeStore,
        title: bannerTitle.trim(),
        desktopImage: bannerDesktopImg.trim(),
        linkUrl: bannerLinkUrl.trim() || undefined,
        sortOrder: Number(bannerSortOrder) || 1,
        isActive: true,
      });
      setNotice("Banner created.");
      setBannerDesktopImg("");
      setBannerLinkUrl("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create banner");
    } finally {
      setBannerSubmitting(false);
    }
  };

  const handleToggleBanner = async (b: StoreBanner) => {
    setError(null);
    try {
      await updateAdminBanner(b.id, { isActive: !(b.isActive ?? true) });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update banner");
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setError(null);
    try {
      await deleteAdminBanner(id);
      setNotice("Banner deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete banner");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Flash Sales &amp; Limited-Time Product Deals
          </h1>
          <p className="text-sm text-slate-500">
            Manage storewide flash drops and product-level limited deals for{" "}
            <span className="font-semibold text-slate-700">{storefrontLabel(activeStore)}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={activeStore}
            disabled={Boolean(storeQuery) || storeChoices.length < 2}
            title={storeQuery ? "Set by the brand selector in the header" : undefined}
            onChange={(e) => {
              setActiveStore(e.target.value as CategoryStore);
              setDealProductId("");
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
              Target Products ({fsProductIds.length} selected)
            </label>
            <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 p-2 text-xs">
              {products.length === 0 ? (
                <p className="text-slate-400">No products loaded.</p>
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
                    <span className="ml-auto text-slate-400">₹{p.price}</span>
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
              Product *
            </label>
            <select
              required
              value={dealProductId}
              onChange={(e) => {
                const id = e.target.value;
                setDealProductId(id);
                const prod = products.find((p) => p.id === id);
                if (prod) {
                  setDealOriginalPrice(String(prod.price));
                  setDealPrice(String(Math.round(prod.price * 0.8)));
                }
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.price})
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

      {/* Store Banners Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Storefront Banners ({banners.length})
          </h2>
        </div>

        <form onSubmit={handleCreateBanner} className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Title *</label>
            <input
              required
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Desktop Image URL *</label>
            <input
              required
              value={bannerDesktopImg}
              onChange={(e) => setBannerDesktopImg(e.target.value)}
              placeholder="https://cdn.example.com/banner.jpg"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Sort Order</label>
            <input
              type="number"
              value={bannerSortOrder}
              onChange={(e) => setBannerSortOrder(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={bannerSubmitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {bannerSubmitting ? "Adding..." : "+ Add Banner"}
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2 font-semibold">Banner</th>
                <th className="px-4 py-2 font-semibold">Order</th>
                <th className="px-4 py-2 font-semibold">Status</th>
                <th className="px-4 py-2 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {banners.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-4 text-center text-slate-400">
                    No banners found for {activeStore}.
                  </td>
                </tr>
              ) : (
                banners.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        {b.desktopImage && (
                          <img src={b.desktopImage} alt={b.title} className="h-8 w-14 rounded object-cover border" />
                        )}
                        <span>{b.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-slate-600">{b.sortOrder ?? 1}</td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => handleToggleBanner(b)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          (b.isActive ?? true)
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {(b.isActive ?? true) ? "ACTIVE" : "INACTIVE"}
                      </button>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => handleDeleteBanner(b.id)}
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

      {/* Flash Sales Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3">
          <h3 className="text-sm font-bold text-slate-900">
            Flash Sales ({flashSales.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Event Name</th>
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
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No flash sales found.
                  </td>
                </tr>
              ) : (
                flashSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                    <td className="px-4 py-3 font-bold text-red-600">
                      {s.discountPercent}% OFF
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {Array.isArray(s.productIds) ? s.productIds.length : 0} linked
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{new Date(s.startTime).toLocaleString()}</div>
                      <div className="text-slate-400">
                        to {new Date(s.endTime).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleFlashSale(s)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          s.isActive
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.isActive ? "ACTIVE" : "INACTIVE"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteFlashSale(s.id)}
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
            Limited-Time Product Deals ({deals.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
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
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No limited-time product deals found.
                  </td>
                </tr>
              ) : (
                deals.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {getProductName(d.productId)}
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-600">
                      ₹{d.dealPrice.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-slate-400 line-through">
                      ₹{d.originalPrice.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(d.endTime).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleDeal(d)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          (d.isActive ?? true)
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {(d.isActive ?? true) ? "ACTIVE" : "INACTIVE"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteDeal(d.id)}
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
    </div>
  );
}
