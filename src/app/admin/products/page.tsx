"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Store,
  Trash2,
} from "lucide-react";
import { AdminLoginDialog } from "@/components/admin/AdminLoginDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { StockUpdateDialog } from "@/components/admin/StockUpdateDialog";
import {
  Button,
  Card,
  Dialog,
  Input,
  Select,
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
import { CategoryApiError, listCategories } from "@/lib/categoriesApi";
import {
  bulkUpdateProductStorefronts,
  deleteProduct,
  getProductById,
  listProducts,
  updateProductStatus,
} from "@/lib/productsApi";
import {
  STOREFRONT_OPTIONS,
  storefrontLabel,
  storesOf,
  type Category,
  type CategoryStore,
} from "@/types/category";
import type { Product, ProductListMeta, ProductStatus } from "@/types/product";

export default function AdminProductsPage() {
  const { notify } = useAffiliateStore();
  const { selectedBrand, brandOptions } = useAdminBrand();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMeta] = useState<ProductListMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [storeFilter, setStoreFilter] = useState<"All" | CategoryStore>("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [subcategoryFilter, setSubcategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ProductStatus>("All");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [stockFilter, setStockFilter] = useState<"All" | "in" | "low" | "out">(
    "All"
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Bulk storefront assignment
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStore, setBulkStore] = useState<CategoryStore>("d-zone");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkErrors, setBulkErrors] = useState<
    Array<{ productId: string; name?: string; reason: string }>
  >([]);

  useEffect(() => {
    setStoreFilter(selectedBrand === "all" ? "All" : selectedBrand);
    setCategoryFilter("All");
    setSubcategoryFilter("All");
    setPage(1);
  }, [selectedBrand]);

  useEffect(() => {
    const token = getAdminToken();
    setHasToken(Boolean(token));
    setAdminUser(getAdminUser());
    if (!token) setLoading(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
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
    if (!getAdminToken()) return;
    try {
      const cats = await listCategories();
      setCategories(Array.isArray(cats) ? cats : []);
    } catch {
      // Non-fatal for product list
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    if (!getAdminToken()) {
      setHasToken(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await listProducts({
        store: storeFilter === "All" ? undefined : storeFilter,
        categoryId: categoryFilter === "All" ? undefined : categoryFilter,
        subcategoryId:
          subcategoryFilter === "All" ? undefined : subcategoryFilter,
        status: statusFilter === "All" ? undefined : statusFilter,
        isFeatured: featuredOnly ? true : undefined,
        stock: stockFilter === "All" ? undefined : stockFilter,
        search: debouncedSearch || undefined,
        page,
        limit: 20,
      });
      setProducts(result.data);
      setMeta(result.meta);
      // Selection is per page; drop ids no longer shown.
      setSelectedIds((prev) => {
        const visible = new Set(result.data.map((p) => p.id));
        return new Set([...prev].filter((id) => visible.has(id)));
      });
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
        setError("Your admin session expired. Please sign in again.");
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to load products."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
    storeFilter,
    categoryFilter,
    subcategoryFilter,
    statusFilter,
    featuredOnly,
    stockFilter,
    debouncedSearch,
    page,
    handleAuthFailure,
  ]);

  useEffect(() => {
    if (hasToken) {
      fetchCategories();
      fetchProducts();
    }
  }, [hasToken, fetchCategories, fetchProducts]);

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
    setProducts([]);
    notify("Signed out of admin session.");
  };

  const handleEditClick = async (row: Product) => {
    try {
      const fresh = await getProductById(row.id);
      setEditing(fresh);
    } catch {
      setEditing(row);
    }
    setFormOpen(true);
  };

  const handleToggleFeatured = async (row: Product) => {
    try {
      const updated = await updateProductStatus(row.id, {
        isFeatured: !row.isFeatured,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === row.id ? { ...p, ...updated } : p))
      );
      notify(
        `${row.name} ${updated.isFeatured ? "featured" : "removed from featured"}.`
      );
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      notify(
        err instanceof Error ? err.message : "Failed to update featured state.",
        "error"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteProduct(deleting.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleting.id));
      notify(`Deleted product "${deleting.name}".`);
      setDeleting(null);
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      notify(
        err instanceof Error ? err.message : "Failed to delete product.",
        "error"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredCategoriesForSelect =
    storeFilter === "All"
      ? categories
      : categories.filter((c) => storesOf(c).includes(storeFilter));

  const subcategoriesForSelect =
    categories.find((c) => c.id === categoryFilter)?.children ?? [];

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allOnPageSelected =
    products.length > 0 && products.every((p) => selectedIds.has(p.id));

  const handleBulkStorefronts = async (mode: "add" | "remove") => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setBulkLoading(true);
    setBulkErrors([]);
    try {
      const updated = await bulkUpdateProductStorefronts(ids, {
        [mode]: [bulkStore],
      });
      const byId = new Map(updated.map((p) => [p.id, p]));
      setProducts((prev) => prev.map((p) => byId.get(p.id) ?? p));
      setSelectedIds(new Set());
      notify(
        `${mode === "add" ? "Added" : "Removed"} ${updated.length} product${
          updated.length === 1 ? "" : "s"
        } ${mode === "add" ? "to" : "from"} ${storefrontLabel(bulkStore)}.`
      );
      // Removing from the filtered storefront drops rows from this view.
      if (mode === "remove" && storeFilter === bulkStore) fetchProducts();
    } catch (err) {
      if (
        err instanceof CategoryApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        handleAuthFailure();
      }
      const details = err instanceof CategoryApiError ? err.details : undefined;
      setBulkErrors(
        Array.isArray(details?.errors)
          ? (details.errors as Array<{
              productId: string;
              name?: string;
              reason: string;
            }>)
          : []
      );
      notify(
        err instanceof Error ? err.message : "Bulk storefront update failed.",
        "error"
      );
    } finally {
      setBulkLoading(false);
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      key: "select",
      header: "",
      render: (row) => (
        <input
          type="checkbox"
          aria-label={`Select ${row.name}`}
          checked={selectedIds.has(row.id)}
          onChange={() => toggleSelected(row.id)}
          onClick={(e) => e.stopPropagation()}
          className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
        />
      ),
    },
    {
      key: "name",
      header: "Product",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[220px]">
          {row.image ? (
            <img
              src={row.image}
              alt={row.name}
              className="w-10 h-10 rounded-lg object-cover border border-[#E5E7EB] shrink-0 bg-[#F3F4F6]"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-center text-xs text-[#9CA3AF] shrink-0">
              IMG
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-[#111111] truncate">
              {row.name}
            </div>
            <div className="text-xs text-[#6B7280] font-mono truncate">
              {row.sku}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "store",
      header: "Storefronts / Category",
      render: (row) => {
        const stores = storesOf(row);
        return (
          <div>
            <div className="flex flex-wrap gap-1">
              {stores.length === 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F4F6] text-[#6B7280] border border-dashed border-[#D1D5DB]">
                  No storefront
                </span>
              )}
              {stores.map((st) => {
                const opt = STOREFRONT_OPTIONS.find((o) => o.value === st);
                const badgeCls =
                  st === "dream-moto"
                    ? "bg-[#111111] text-white"
                    : st === "d-zone"
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200";
                return (
                  <span
                    key={st}
                    title={opt?.label || st}
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeCls}`}
                  >
                    {opt?.short || st}
                  </span>
                );
              })}
            </div>
            <div className="text-xs text-[#6B7280] mt-1">
              {row.category?.name || "—"}
              {row.subcategory ? ` · ${row.subcategory}` : ""}
            </div>
          </div>
        );
      },
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      sortable: true,
      sortValue: (row) => row.price,
      render: (row) => (
        <div>
          <div className="font-semibold text-[#111111]">{row.price}</div>
          {row.oldPrice ? (
            <div className="text-[11px] text-[#9CA3AF] line-through">
              {row.oldPrice}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      align: "right",
      sortable: true,
      sortValue: (row) => row.stock,
      render: (row) => (
        <div className="inline-flex flex-col items-end">
          <span
            className={`font-semibold ${
              row.stock <= 5 ? "text-red-600" : "text-[#111111]"
            }`}
          >
            {row.stock}
          </span>
          {row.variants && row.variants.length > 0 && (
            <span className="text-[11px] text-[#6B7280]">
              {row.variants.length} variants
            </span>
          )}
        </div>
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
            title={row.isFeatured ? "Unfeature" : "Feature product"}
            onClick={() => handleToggleFeatured(row)}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                row.isFeatured ? "fill-amber-400 text-amber-500" : ""
              }`}
            />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Update stock"
            onClick={() => setStockTarget(row)}
          >
            <Boxes className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Edit product"
            onClick={() => handleEditClick(row)}
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Delete product"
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
            Products Catalog
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            One product record per item, shown on any mix of D-Zone, Dream
            Moto and Decore Dreams, with one shared stock.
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
                Add Product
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
            Sign in with your D-Zone ADMIN credentials to manage products and
            inventory.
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
          <Card className="p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="search"
                  placeholder="Search products by name, slug, or SKU..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={storeFilter}
                  onChange={(e) => {
                    setStoreFilter(e.target.value as "All" | CategoryStore);
                    setCategoryFilter("All");
                    setPage(1);
                  }}
                  className="w-36"
                >
                  {brandOptions.map((opt) => (
                    <option key={opt.value} value={opt.value === "all" ? "All" : opt.value}>
                      {opt.value === "all" ? "All Stores" : opt.label}
                    </option>
                  ))}
                </Select>

                <Select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setSubcategoryFilter("All");
                    setPage(1);
                  }}
                  className="w-40"
                >
                  <option value="All">All Categories</option>
                  {filteredCategoriesForSelect.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={subcategoryFilter}
                  onChange={(e) => {
                    setSubcategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  disabled={subcategoriesForSelect.length === 0}
                  className="w-40"
                >
                  <option value="All">All Subcategories</option>
                  {subcategoriesForSelect.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={stockFilter}
                  onChange={(e) => {
                    setStockFilter(e.target.value as "All" | "in" | "low" | "out");
                    setPage(1);
                  }}
                  className="w-32"
                >
                  <option value="All">All Stock</option>
                  <option value="in">In stock</option>
                  <option value="low">Low stock</option>
                  <option value="out">Out of stock</option>
                </Select>

                <Select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as "All" | ProductStatus);
                    setPage(1);
                  }}
                  className="w-32"
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </Select>

                <Button
                  variant="outline"
                  onClick={fetchProducts}
                  disabled={loading}
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#4B5563]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => {
                    setFeaturedOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                Featured only
              </label>
              <span className="ml-auto text-[#6B7280]">
                Total: <strong className="text-[#111111]">{meta.total}</strong>{" "}
                products
              </span>
            </div>
          </Card>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={fetchProducts}>
                Retry
              </Button>
            </div>
          )}

          {/* Bulk storefront assignment */}
          <Card className="p-3 flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#4B5563]">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={() =>
                  setSelectedIds(
                    allOnPageSelected
                      ? new Set()
                      : new Set(products.map((p) => p.id))
                  )
                }
                className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
              />
              Select page
            </label>
            <span className="text-[#6B7280]">
              <strong className="text-[#111111]">{selectedIds.size}</strong>{" "}
              selected
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Store className="w-3.5 h-3.5 text-[#6B7280]" />
              <Select
                value={bulkStore}
                onChange={(e) => setBulkStore(e.target.value as CategoryStore)}
                className="w-36"
              >
                {STOREFRONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedIds.size === 0 || bulkLoading}
                onClick={() => handleBulkStorefronts("add")}
              >
                Add to storefront
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedIds.size === 0 || bulkLoading}
                onClick={() => handleBulkStorefronts("remove")}
                title="Removes the products from this storefront only; they are not deleted"
              >
                Remove from storefront
              </Button>
            </div>
          </Card>

          {bulkErrors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
              <div className="flex items-center justify-between gap-3">
                <strong>Nothing was changed. Fix these products or deselect them:</strong>
                <button
                  type="button"
                  className="text-amber-700 hover:underline"
                  onClick={() => setBulkErrors([])}
                >
                  Dismiss
                </button>
              </div>
              <ul className="list-disc pl-5">
                {bulkErrors.map((e) => (
                  <li key={e.productId}>
                    {e.name ||
                      products.find((p) => p.id === e.productId)?.name ||
                      e.productId}
                    : {e.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DataTable
            data={products}
            columns={columns}
            rowKey={(row) => row.id}
            pageSize={20}
            loading={loading}
            emptyTitle="No products found"
            emptyDescription="Create a new product or adjust your filters."
          />

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} items)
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

      <ProductFormDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        editing={editing}
        categories={categories}
        existingSkus={products.flatMap((p) => [
          p.sku,
          ...((p.variants || []).map((v) => v.sku).filter(Boolean)),
        ])}
        defaultStore={storeFilter === "All" ? "dream-moto" : storeFilter}
        onAuthError={handleAuthFailure}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            setProducts((prev) =>
              prev.map((p) => (p.id === saved.id ? saved : p))
            );
            notify(`Updated product "${saved.name}".`);
          } else {
            fetchProducts();
            notify(`Created product "${saved.name}".`);
          }
        }}
      />

      <StockUpdateDialog
        open={Boolean(stockTarget)}
        onClose={() => setStockTarget(null)}
        product={stockTarget}
        onAuthError={handleAuthFailure}
        onUpdated={(updated) => {
          setProducts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          notify(`Updated stock for "${updated.name}" (${updated.stock}).`);
        }}
      />

      <Dialog
        open={Boolean(deleting)}
        onClose={() => !deleteLoading && setDeleting(null)}
        title="Delete Product"
        description="This action cannot be undone."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#374151]">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[#111111]">
              {deleting?.name}
            </span>{" "}
            ({deleting?.sku})?
          </p>
          <p className="text-xs text-[#6B7280]">
            This deletes the product from every storefront. To take it off one
            storefront only, use Edit or the storefront bulk actions instead.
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
