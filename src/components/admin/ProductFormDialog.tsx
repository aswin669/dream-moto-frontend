"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import {
  Button,
  Dialog,
  Input,
  Select,
  Textarea,
} from "@/components/admin/ui/primitives";
import { createProduct, updateProduct } from "@/lib/productsApi";
import { uploadAdminMedia } from "@/lib/uploadApi";
import type { Category, CategoryStore } from "@/types/category";
import type {
  Product,
  ProductPayload,
  ProductStatus,
  ProductVariant,
} from "@/types/product";

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function generateUniqueSku(
  store: CategoryStore,
  categoryLabel: string,
  existingSkus: string[]
): string {
  const storePrefix = store === "dream-decore" ? "DD" : "DM";
  const cleanedCat = categoryLabel.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const catPrefix = (cleanedCat.slice(0, 3) || "PRD").padEnd(3, "X");
  const used = new Set(existingSkus.map((s) => s.trim().toUpperCase()).filter(Boolean));

  for (let i = 0; i < 50; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${storePrefix}-${catPrefix}-${num}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${storePrefix}-${catPrefix}-${Date.now().toString().slice(-5)}`;
}

function generateUniqueVariantSku(
  baseSku: string,
  existingSkus: string[],
  currentVariants: ProductVariant[]
): string {
  const base = (baseSku || "PRD").trim().toUpperCase();
  const used = new Set([
    ...existingSkus.map((s) => s.trim().toUpperCase()),
    ...currentVariants.map((v) => (v.sku || "").trim().toUpperCase()),
  ]);
  let idx = currentVariants.length + 1;
  while (used.has(`${base}-V${idx}`)) {
    idx++;
  }
  return `${base}-V${idx}`;
}

interface SpecRow {
  key: string;
  value: string;
}

export function ProductFormDialog({
  open,
  onClose,
  editing,
  categories,
  existingSkus = [],
  defaultStore = "dream-moto",
  onSaved,
  onAuthError,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Product | null;
  categories: Category[];
  existingSkus?: string[];
  defaultStore?: CategoryStore;
  onSaved: (product: Product, isEdit: boolean) => void;
  onAuthError?: () => void;
}) {
  const [store, setStore] = useState<CategoryStore>(defaultStore);
  const [categoryId, setCategoryId] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [sku, setSku] = useState("");
  const [skuEdited, setSkuEdited] = useState(false);
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [status, setStatus] = useState<ProductStatus>("Active");
  const [tag, setTag] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [image, setImage] = useState("");
  const [gallery, setGallery] = useState<string[]>([]);
  const [galleryInput, setGalleryInput] = useState("");
  const [description, setDescription] = useState("");
  const [sizesInput, setSizesInput] = useState("");
  const [colorsInput, setColorsInput] = useState("");
  const [specsRows, setSpecsRows] = useState<SpecRow[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  const [uploadingPrimary, setUploadingPrimary] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const storeCategories = useMemo(
    () => categories.filter((c) => c.store === store),
    [categories, store]
  );

  const selectedCategory = useMemo(
    () => storeCategories.find((c) => c.id === categoryId) || null,
    [storeCategories, categoryId]
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setStore(editing.store);
      setCategoryId(editing.categoryId || "");
      setSubcategory(editing.subcategory || "");
      setName(editing.name);
      setSlug(editing.slug);
      setSlugEdited(true);
      setSku(editing.sku);
      setSkuEdited(true);
      setPrice(String(editing.price ?? ""));
      setOldPrice(editing.oldPrice != null ? String(editing.oldPrice) : "");
      setStock(String(editing.stock ?? 0));
      setStatus(editing.status);
      setTag(editing.tag || "");
      setIsFeatured(Boolean(editing.isFeatured));
      setIsBestseller(Boolean(editing.isBestseller));
      setImage(editing.image || "");
      setGallery(Array.isArray(editing.gallery) ? editing.gallery : []);
      setGalleryInput("");
      setDescription(editing.description || "");
      setSizesInput((editing.sizes || []).join(", "));
      setColorsInput((editing.colors || []).join(", "));
      const specEntries = editing.specs ? Object.entries(editing.specs) : [];
      setSpecsRows(specEntries.map(([key, value]) => ({ key, value: String(value) })));
      setVariants(
        Array.isArray(editing.variants)
          ? editing.variants.map((v) => ({
              size: v.size || "",
              color: v.color || "",
              sku: v.sku || "",
              price: v.price ?? null,
              stock: Number(v.stock ?? 0),
            }))
          : []
      );
    } else {
      const initialCats = categories.filter((c) => c.store === defaultStore);
      const firstCat = initialCats[0];
      setStore(defaultStore);
      setCategoryId(firstCat?.id || "");
      setSubcategory("");
      setName("");
      setSlug("");
      setSlugEdited(false);
      setSku(
        generateUniqueSku(
          defaultStore,
          firstCat?.slug || firstCat?.name || "PRD",
          existingSkus
        )
      );
      setSkuEdited(false);
      setPrice("");
      setOldPrice("");
      setStock("0");
      setStatus("Active");
      setTag("");
      setIsFeatured(false);
      setIsBestseller(false);
      setImage("");
      setGallery([]);
      setGalleryInput("");
      setDescription("");
      setSizesInput("");
      setColorsInput("");
      setSpecsRows([]);
      setVariants([]);
    }
  }, [open, editing, defaultStore, categories]);

  const handleStoreChange = (nextStore: CategoryStore) => {
    setStore(nextStore);
    const nextCats = categories.filter((c) => c.store === nextStore);
    const firstCat = nextCats[0];
    setCategoryId(firstCat?.id || "");
    setSubcategory("");
    if (!editing && !skuEdited) {
      setSku(
        generateUniqueSku(
          nextStore,
          firstCat?.slug || firstCat?.name || "PRD",
          existingSkus
        )
      );
    }
  };

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    if (!editing && !skuEdited) {
      const cat = storeCategories.find((c) => c.id === nextCatId);
      setSku(
        generateUniqueSku(
          store,
          cat?.slug || cat?.name || "PRD",
          existingSkus
        )
      );
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !editing) {
      setSlug(toSlug(val));
    }
  };

  const handlePrimaryUpload = async (file: File) => {
    setUploadingPrimary(true);
    setError(null);
    try {
      const uploaded = await uploadAdminMedia(file);
      setImage(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingPrimary(false);
    }
  };

  const handleGalleryUpload = async (files: FileList) => {
    setUploadingGallery(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await uploadAdminMedia(file);
        urls.push(uploaded.url);
      }
      setGallery((prev) => Array.from(new Set([...prev, ...urls])));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gallery upload failed.");
    } finally {
      setUploadingGallery(false);
    }
  };

  const addGalleryUrl = () => {
    const trimmed = galleryInput.trim();
    if (!trimmed) return;
    setGallery((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setGalleryInput("");
  };

  const totalVariantStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    const parsedSpecs: Record<string, string> = {};
    for (const row of specsRows) {
      if (row.key.trim()) {
        parsedSpecs[row.key.trim()] = row.value.trim();
      }
    }

    const cleanedVariants = variants
      .filter((v) => v.size.trim() || v.color.trim() || v.sku.trim())
      .map((v) => ({
        size: v.size.trim(),
        color: v.color.trim(),
        sku: v.sku.trim(),
        ...(v.price != null && !Number.isNaN(Number(v.price))
          ? { price: Number(v.price) }
          : {}),
        stock: Math.max(0, Number(v.stock) || 0),
      }));

    const payload: ProductPayload = {
      store,
      categoryId,
      subcategory: subcategory.trim() || undefined,
      name: name.trim(),
      slug: (slug.trim() || toSlug(name)).toLowerCase(),
      sku: sku.trim(),
      price: Number(price) || 0,
      oldPrice: oldPrice.trim() ? Number(oldPrice) : undefined,
      status,
      isFeatured,
      isBestseller,
      tag: tag.trim() || undefined,
      image: image.trim() || undefined,
      gallery,
      description: description.trim() || undefined,
      specs: parsedSpecs,
      sizes: sizesInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      colors: colorsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      ...(cleanedVariants.length > 0
        ? { variants: cleanedVariants }
        : { stock: Math.max(0, Number(stock) || 0) }),
    };

    setSubmitting(true);
    try {
      const saved = editing
        ? await updateProduct(editing.id, payload)
        : await createProduct(payload);
      onSaved(saved, Boolean(editing));
      onClose();
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status: number }).status)
          : 0;
      if (statusCode === 401 || statusCode === 403) {
        onAuthError?.();
      }
      setError(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "Edit Product" : "Add Product"}
      description={
        editing
          ? `Update ${editing.name} (${editing.sku})`
          : "Create a new product with pricing, media, specs, and variants."
      }
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Store, Category, Subcategory */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Store <span className="text-[#ED1F24]">*</span>
            </label>
            <Select
              value={store}
              onChange={(e) => handleStoreChange(e.target.value as CategoryStore)}
            >
              <option value="dream-moto">dream-moto</option>
              <option value="dream-decore">dream-decore</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Category <span className="text-[#ED1F24]">*</span>
            </label>
            <Select
              required
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              <option value="">Select category...</option>
              {storeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Subcategory
            </label>
            <Input
              list="cat-subcategories"
              placeholder="e.g. Full Face"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
            />
            <datalist id="cat-subcategories">
              {(selectedCategory?.subcategories || []).map((sub) => (
                <option key={sub} value={sub} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Name, Slug, SKU */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Product Name <span className="text-[#ED1F24]">*</span>
            </label>
            <Input
              required
              placeholder="Apex Carbon Helmet"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Slug <span className="text-[#ED1F24]">*</span>
            </label>
            <Input
              required
              placeholder="apex-carbon-helmet"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value);
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              SKU <span className="text-[#ED1F24]">*</span>
            </label>
            <div className="flex gap-1.5">
              <Input
                required
                placeholder="DM-HLM-4821"
                value={sku}
                onChange={(e) => {
                  setSkuEdited(true);
                  setSku(e.target.value);
                }}
              />
              <Button
                type="button"
                variant="outline"
                title="Generate unique SKU"
                onClick={() => {
                  setSkuEdited(false);
                  setSku(
                    generateUniqueSku(
                      store,
                      selectedCategory?.slug || selectedCategory?.name || "PRD",
                      existingSkus
                    )
                  );
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Price, Old Price, Status, Tag */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Price <span className="text-[#ED1F24]">*</span>
            </label>
            <Input
              type="number"
              step="0.01"
              min={0}
              required
              placeholder="299.99"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Old Price
            </label>
            <Input
              type="number"
              step="0.01"
              min={0}
              placeholder="349.99"
              value={oldPrice}
              onChange={(e) => setOldPrice(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Status
            </label>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductStatus)}
            >
              <option value="Active">Active</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Badge Tag
            </label>
            <Input
              placeholder="BEST SELLER"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
            />
          </div>
        </div>

        {/* Flags */}
        <div className="flex flex-wrap items-center gap-6 py-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
            />
            Featured Product
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={isBestseller}
              onChange={(e) => setIsBestseller(e.target.checked)}
              className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
            />
            Bestseller
          </label>
        </div>

        {/* Primary Image + Upload */}
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Primary Image
          </label>
          <div className="flex items-center gap-2">
            {image && (
              <img
                src={image}
                alt="Preview"
                className="w-9 h-9 rounded-lg object-cover border border-[#E5E7EB] shrink-0"
              />
            )}
            <Input
              type="url"
              placeholder="https://cdn.example.com/helmet.jpg"
              value={image}
              onChange={(e) => setImage(e.target.value)}
            />
            <label className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 mr-1.5" />
              {uploadingPrimary ? "Uploading..." : "Upload"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
                className="hidden"
                disabled={uploadingPrimary}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handlePrimaryUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {/* Gallery */}
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Gallery Images
          </label>
          <div className="flex gap-2">
            <Input
              type="url"
              placeholder="Paste gallery image URL..."
              value={galleryInput}
              onChange={(e) => setGalleryInput(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={addGalleryUrl}
              disabled={!galleryInput.trim()}
            >
              Add URL
            </Button>
            <label className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 mr-1.5" />
              {uploadingGallery ? "Uploading..." : "Upload"}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
                className="hidden"
                disabled={uploadingGallery}
                onChange={(e) => {
                  if (e.target.files?.length) handleGalleryUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {gallery.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {gallery.map((url) => (
                <div
                  key={url}
                  className="relative group w-14 h-14 rounded-lg border border-[#E5E7EB] overflow-hidden bg-[#F8F9FA]"
                >
                  <img
                    src={url}
                    alt="Gallery"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setGallery((prev) => prev.filter((item) => item !== url))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Remove image"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Description
          </label>
          <Textarea
            rows={2}
            placeholder="Lightweight carbon fiber helmet..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Sizes & Colors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Sizes (comma-separated)
            </label>
            <Input
              placeholder="S, M, L, XL"
              value={sizesInput}
              onChange={(e) => setSizesInput(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Colors (comma-separated)
            </label>
            <Input
              placeholder="Matte Black, Carbon Red"
              value={colorsInput}
              onChange={(e) => setColorsInput(e.target.value)}
            />
          </div>
        </div>

        {/* Specs */}
        <div className="border border-[#E5E7EB] rounded-lg p-3 space-y-2 bg-[#F9FAFB]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#111111]">
              Specifications
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setSpecsRows((prev) => [...prev, { key: "", value: "" }])
              }
            >
              <Plus className="w-3 h-3" /> Add Spec
            </Button>
          </div>
          {specsRows.map((row, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                placeholder="Key (e.g. Safety Standard)"
                value={row.key}
                onChange={(e) =>
                  setSpecsRows((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, key: e.target.value } : r
                    )
                  )
                }
              />
              <Input
                placeholder="Value (e.g. ECE 22.06)"
                value={row.value}
                onChange={(e) =>
                  setSpecsRows((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, value: e.target.value } : r
                    )
                  )
                }
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  setSpecsRows((prev) => prev.filter((_, i) => i !== idx))
                }
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
              </Button>
            </div>
          ))}
        </div>

        {/* Variants & Stock */}
        <div className="border border-[#E5E7EB] rounded-lg p-3 space-y-2 bg-[#F9FAFB]">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#111111]">
                Variants
              </span>
              <span className="text-[11px] text-[#6B7280] ml-2">
                {variants.length > 0
                  ? `Total computed stock: ${totalVariantStock}`
                  : "Optional — if omitted, product stock is used directly."}
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setVariants((prev) => [
                  ...prev,
                  {
                    size: "",
                    color: "",
                    sku: generateUniqueVariantSku(sku, existingSkus, prev),
                    price: null,
                    stock: 0,
                  },
                ])
              }
            >
              <Plus className="w-3 h-3" /> Add Variant
            </Button>
          </div>

          {variants.length === 0 ? (
            <div className="max-w-[180px]">
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Product Stock
              </label>
              <Input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <Input
                    className="col-span-2"
                    placeholder="Size"
                    value={v.size}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, size: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    className="col-span-3"
                    placeholder="Color"
                    value={v.color}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, color: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    className="col-span-3"
                    placeholder="Variant SKU"
                    value={v.sku}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, sku: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={0}
                    placeholder="Stock"
                    value={v.stock}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, stock: Number(e.target.value) || 0 }
                            : item
                        )
                      )
                    }
                  />
                  <div className="col-span-2 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? editing
                ? "Saving..."
                : "Creating..."
              : editing
                ? "Save Changes"
                : "Create Product"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
