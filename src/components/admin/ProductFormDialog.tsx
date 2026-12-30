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
import {
  STOREFRONT_OPTIONS,
  storefrontLabel,
  storesOf,
  type Category,
  type CategoryStore,
} from "@/types/category";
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
  const storePrefix =
    store === "dream-decore" ? "DD" : store === "d-zone" ? "DZ" : "DM";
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

/** Images per product: 1 primary + the rest in the gallery. The API enforces the same limit. */
const MAX_IMAGES = 6;

/** Exactly MAX_IMAGES slots, padded with empty ones. */
function toImageSlots(urls: string[] = []): string[] {
  return Array.from({ length: MAX_IMAGES }, (_, i) => urls[i] || "");
}

interface SpecRow {
  key: string;
  value: string;
}

/** Names of form fields, for the API's per-field validation errors. */
const FIELD_LABELS: Record<string, string> = {
  name: "Product Name",
  slug: "Slug",
  sku: "SKU",
  price: "Price",
  oldPrice: "Old Price",
  tag: "Badge Tag",
  image: "Primary image URL",
  gallery: "Gallery image URLs",
  description: "Description",
  weight: "Weight",
  dimensions: "Dimensions",
  shippingWeightGrams: "Packed weight (g)",
  packageLengthCm: "Box length",
  packageWidthCm: "Box width",
  packageHeightCm: "Box height",
  seoTitle: "SEO Title",
  seoDescription: "SEO Description",
  variants: "Variants",
  categoryId: "Category",
  placements: "Category per storefront",
  sizes: "Sizes",
  colors: "Colours",
  specs: "Specifications",
};

/** The API error, plus which fields it rejected when it says so. */
function describeSaveError(err: unknown): string {
  if (!(err instanceof Error)) return "Failed to save product.";
  const details = (err as { details?: { fieldErrors?: Record<string, string[]> } }).details;
  const fields = details?.fieldErrors ? Object.entries(details.fieldErrors) : [];
  if (!fields.length) return err.message;
  const parts = fields.map(([key, msgs]) => `${FIELD_LABELS[key] ?? key}: ${(msgs ?? [])[0] ?? "invalid"}`);
  return `${err.message}. Check: ${parts.join("; ")}`;
}

export function ProductFormDialog({
  open,
  onClose,
  editing,
  categories,
  existingSkus = [],
  defaultStore,
  onSaved,
  onAuthError,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Product | null;
  categories: Category[];
  existingSkus?: string[];
  /** Store being worked on (header switcher); ticked for new products. None when viewing all stores. */
  defaultStore?: CategoryStore;
  onSaved: (product: Product, isEdit: boolean) => void;
  onAuthError?: () => void;
}) {
  // New products start with no storefront: the admin picks them explicitly.
  const [stores, setStores] = useState<CategoryStore[]>([]);
  // Category chosen for each ticked storefront.
  const [place, setPlace] = useState<
    Partial<Record<CategoryStore, { categoryId: string }>>
  >({});
  // Only used while no storefront is ticked (a Draft still needs a category).
  const [draftCategoryId, setDraftCategoryId] = useState("");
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
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [imageSlots, setImageSlots] = useState<string[]>(() => toImageSlots());
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [sizesInput, setSizesInput] = useState("");
  const [colorsInput, setColorsInput] = useState("");
  const [weight, setWeight] = useState("");
  const [dimLength, setDimLength] = useState("");
  const [dimWidth, setDimWidth] = useState("");
  const [dimHeight, setDimHeight] = useState("");
  const [shipGrams, setShipGrams] = useState("");
  const [boxLength, setBoxLength] = useState("");
  const [boxWidth, setBoxWidth] = useState("");
  const [boxHeight, setBoxHeight] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [specsRows, setSpecsRows] = useState<SpecRow[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoriesFor = (store: CategoryStore, keepId?: string) =>
    categories.filter(
      (c) => c.id === keepId || storesOf(c).includes(store)
    );

  // Category of the first ticked storefront: names the SKU and is the
  // product's main category.
  const mainCategoryId = stores.length
    ? place[stores[0]]?.categoryId || ""
    : draftCategoryId;
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === mainCategoryId) || null,
    [categories, mainCategoryId]
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setStores(storesOf(editing));
      setDraftCategoryId(editing.categoryId || "");
      const next: typeof place = {};
      for (const st of storesOf(editing)) {
        const pl = editing.placements?.find((p) => p.store === st);
        next[st] = { categoryId: pl ? pl.categoryId : editing.categoryId || "" };
      }
      setPlace(next);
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
      setIsNewArrival(Boolean(editing.isNewArrival));
      const g = Array.isArray(editing.gallery) ? editing.gallery : [];
      setImageSlots(toImageSlots([editing.image || "", ...g]));
      setDescription(editing.description || "");
      setSizesInput((editing.sizes || []).join(", "));
      setColorsInput((editing.colors || []).join(", "));
      setWeight(editing.weight || "");
      setDimLength(editing.dimensions?.length != null ? String(editing.dimensions.length) : "");
      setDimWidth(editing.dimensions?.width != null ? String(editing.dimensions.width) : "");
      setDimHeight(editing.dimensions?.height != null ? String(editing.dimensions.height) : "");
      setShipGrams(editing.shippingWeightGrams != null ? String(editing.shippingWeightGrams) : "");
      setBoxLength(editing.packageLengthCm != null ? String(editing.packageLengthCm) : "");
      setBoxWidth(editing.packageWidthCm != null ? String(editing.packageWidthCm) : "");
      setBoxHeight(editing.packageHeightCm != null ? String(editing.packageHeightCm) : "");
      setSeoTitle(editing.seoTitle || "");
      setSeoDescription(editing.seoDescription || "");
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
      setStores(defaultStore ? [defaultStore] : []);
      setPlace(defaultStore ? { [defaultStore]: { categoryId: "" } } : {});
      setDraftCategoryId("");
      setName("");
      setSlug("");
      setSlugEdited(false);
      setSku(generateUniqueSku(defaultStore ?? "d-zone", "PRD", existingSkus));
      setSkuEdited(false);
      setPrice("");
      setOldPrice("");
      setStock("0");
      setStatus("Active");
      setTag("");
      setIsFeatured(false);
      setIsBestseller(false);
      setIsNewArrival(false);
      setImageSlots(toImageSlots());
      setDescription("");
      setSizesInput("");
      setColorsInput("");
      setWeight("");
      setDimLength("");
      setDimWidth("");
      setDimHeight("");
      setShipGrams("");
      setBoxLength("");
      setBoxWidth("");
      setBoxHeight("");
      setSeoTitle("");
      setSeoDescription("");
      setSpecsRows([]);
      setVariants([]);
    }
  }, [open, editing, defaultStore, categories]);

  const skuFor = (store: CategoryStore, cat?: Category | null) =>
    generateUniqueSku(store, cat?.slug || cat?.name || "PRD", existingSkus);

  const handleToggleStore = (targetStore: CategoryStore) => {
    const on = stores.includes(targetStore);
    const nextStores = on
      ? stores.filter((s) => s !== targetStore)
      : [...stores, targetStore];
    setStores(nextStores);
    const nextPlace = { ...place };
    if (on) {
      delete nextPlace[targetStore];
    } else {
      // Start from the category already chosen elsewhere if it is also on
      // this storefront; otherwise the admin picks one.
      const carry = stores.map((s) => place[s]?.categoryId).find(Boolean);
      const carryCat = categories.find((c) => c.id === carry);
      const fits = carryCat && storesOf(carryCat).includes(targetStore);
      nextPlace[targetStore] = { categoryId: fits ? carryCat.id : "" };
    }
    setPlace(nextPlace);
    if (!editing && !skuEdited && nextStores.length > 0) {
      const first = categories.find(
        (c) => c.id === nextPlace[nextStores[0]]?.categoryId
      );
      setSku(skuFor(nextStores[0], first));
    }
  };

  const handleCategoryChange = (store: CategoryStore, nextCatId: string) => {
    const nextCat = categories.find((c) => c.id === nextCatId);
    setPlace({ ...place, [store]: { categoryId: nextCatId } });
    if (!editing && !skuEdited && store === stores[0]) {
      setSku(skuFor(store, nextCat));
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !editing) {
      setSlug(toSlug(val));
    }
  };

  const handleSlotUpload = async (slotIndex: number, file: File) => {
    setUploadingSlot(slotIndex);
    setError(null);
    try {
      const uploaded = await uploadAdminMedia(file);
      setImageSlots((prev) => {
        const next = [...prev];
        next[slotIndex] = uploaded.url;
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const totalVariantStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (stores.length === 0 && status === "Active") {
      setError(
        "Select at least one storefront before publishing, or set Status to Draft."
      );
      return;
    }

    for (const st of stores) {
      if (!place[st]?.categoryId) {
        setError(`Pick a category for ${storefrontLabel(st)}.`);
        return;
      }
    }
    if (stores.length === 0 && !draftCategoryId) {
      setError("Please select a category.");
      return;
    }

    // Shipping fields: whole grams, box sizes above 0.
    if (shipGrams.trim()) {
      const g = Math.round(Number(shipGrams));
      if (!Number.isFinite(g) || g < 1 || g > 100000) {
        setError("Packed weight must be in grams, between 1 and 100000 (e.g. 250 for 250 g, 1500 for 1.5 kg).");
        return;
      }
    }
    for (const [label, v] of [
      ["Box length", boxLength],
      ["Box width", boxWidth],
      ["Box height", boxHeight],
    ] as const) {
      if (v.trim() && !(Number(v) > 0 && Number(v) <= 500)) {
        setError(`${label} must be between 0.1 and 500 cm, or left empty.`);
        return;
      }
    }

    if (Number(price) <= 0) {
      setError("Price must be more than ₹0.");
      return;
    }
    if (oldPrice.trim() && Number(oldPrice) <= Number(price)) {
      setError("Old price is shown crossed out, so it must be higher than the price. Leave it empty if there is no discount.");
      return;
    }

    const nonEmptyImages = imageSlots.map((s) => s.trim()).filter(Boolean);
    if (nonEmptyImages.length === 0) {
      setError("Please provide at least one primary product image.");
      return;
    }
    const [primaryImg, ...galleryImgs] = nonEmptyImages;

    const parsedSpecs: Record<string, string> = {};
    for (const row of specsRows) {
      if (row.key.trim()) {
        parsedSpecs[row.key.trim()] = row.value.trim();
      }
    }

    const cleanedVariants = variants
      .filter((v) => v.size.trim() || v.color.trim() || v.sku.trim())
      .map((v) => ({
        size: v.size.trim() || null,
        color: v.color.trim() || null,
        sku: v.sku.trim() || null,
        ...(v.price != null && !Number.isNaN(Number(v.price))
          ? { price: Number(v.price) }
          : {}),
        stock: Math.max(0, Number(v.stock) || 0),
      }));

    const hasDimensions =
      dimLength.trim() || dimWidth.trim() || dimHeight.trim();

    const payload: ProductPayload = {
      stores,
      store: stores[0],
      categoryId: mainCategoryId,
      placements: stores.map((st) => ({
        store: st,
        categoryId: place[st]!.categoryId,
      })),
      name: name.trim(),
      slug: (slug.trim() || toSlug(name)).toLowerCase(),
      sku: sku.trim(),
      price: Number(price) || 0,
      oldPrice: oldPrice.trim() ? Number(oldPrice) : null,
      status,
      isFeatured,
      isBestseller,
      isNewArrival,
      tag: tag.trim() || null,
      image: primaryImg,
      gallery: galleryImgs,
      description: description.trim() || null,
      specs: parsedSpecs,
      sizes: sizesInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      colors: colorsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      weight: weight.trim() || null,
      ...(hasDimensions
        ? {
            dimensions: {
              length: dimLength.trim() ? Number(dimLength) : null,
              width: dimWidth.trim() ? Number(dimWidth) : null,
              height: dimHeight.trim() ? Number(dimHeight) : null,
              unit: "cm",
            },
          }
        : { dimensions: null }),
      shippingWeightGrams: shipGrams.trim() ? Math.round(Number(shipGrams)) : null,
      packageLengthCm: boxLength.trim() ? Number(boxLength) : null,
      packageWidthCm: boxWidth.trim() ? Number(boxWidth) : null,
      packageHeightCm: boxHeight.trim() ? Number(boxHeight) : null,
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      ...(cleanedVariants.length > 0
        ? { variants: cleanedVariants }
        : { variants: [], stock: Math.max(0, Number(stock) || 0) }),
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
      if (statusCode === 401) {
        onAuthError?.();
      }
      setError(describeSaveError(err));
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

        {/* Storefront Visibility */}
        <div className="border border-[#E5E7EB] rounded-lg p-3 bg-[#F9FAFB]">
          <label className="block text-xs font-semibold text-[#111111] mb-2">
            Storefront Visibility
            <span className="font-normal text-[#6B7280] ml-2">
              One product record; tick every storefront it should appear on
            </span>
          </label>
          <div className="flex flex-wrap gap-4">
            {STOREFRONT_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={stores.includes(opt.value)}
                  onChange={() => handleToggleStore(opt.value)}
                  className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
                />
                {opt.label}
              </label>
            ))}
          </div>
          {stores.length === 0 && (
            <p className="mt-2 text-[11px] text-amber-700">
              No storefront selected: this product can be saved as a Draft but
              not published.
            </p>
          )}
          {editing && editing.status === "Active" && (
            <p className="mt-2 text-[11px] text-[#6B7280]">
              Unticking a storefront removes the product from that storefront
              only (and from its deals and flash sales). The product is not
              deleted.
            </p>
          )}
        </div>

        {/* Category, one row per ticked storefront */}
        <div className="space-y-3">
          {stores.length === 0 ? (
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Category <span className="text-[#ED1F24]">*</span>
              </label>
              <Select
                required
                value={draftCategoryId}
                onChange={(e) => setDraftCategoryId(e.target.value)}
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({storesOf(c).map(storefrontLabel).join(", ")})
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            stores.map((st) => {
              const cur = place[st] ?? { categoryId: "" };
              const options = categoriesFor(st, cur.categoryId);
              return (
                <div
                  key={st}
                  className="rounded-lg border border-[#E5E7EB] p-3"
                >
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Category on {storefrontLabel(st)}{" "}
                      <span className="text-[#ED1F24]">*</span>
                    </label>
                    <Select
                      value={cur.categoryId}
                      onChange={(e) => handleCategoryChange(st, e.target.value)}
                    >
                      <option value="">Select category...</option>
                      {options.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                    {options.length === 0 && (
                      <p className="mt-1 text-[11px] text-amber-700">
                        {storefrontLabel(st)} has no categories yet. Create one
                        in Categories first.
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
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
                      stores[0] || defaultStore || "d-zone",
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
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={isNewArrival}
              onChange={(e) => setIsNewArrival(e.target.checked)}
              className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
            />
            New Arrival
          </label>
        </div>

        {/* Product Images */}
        <div className="border border-[#E5E7EB] rounded-lg p-3 space-y-2.5 bg-[#F9FAFB]">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-semibold text-[#111111]">
              Product Images (up to {MAX_IMAGES}) <span className="text-[#ED1F24]">*</span>
            </span>
            <span className="text-[11px] text-[#6B7280]">
              Image 1 is Primary Thumbnail; Images 2–{MAX_IMAGES} appear in Gallery
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {imageSlots.map((slotUrl, idx) => (
              <div
                key={idx}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white border border-[#E5E7EB] rounded-lg p-2"
              >
                <div className="w-10 h-10 rounded-md border border-[#E5E7EB] bg-[#F8F9FA] overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-semibold text-[#9CA3AF]">
                  {slotUrl ? (
                    <img
                      src={slotUrl}
                      alt={`Product ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    `#${idx + 1}`
                  )}
                </div>
                <div className="flex-1 basis-[calc(100%-3rem)] sm:basis-0 min-w-0">
                  <div className="text-[10px] font-medium text-[#6B7280] mb-0.5">
                    {idx === 0 ? "Image 1 (Primary)" : `Image ${idx + 1} (Gallery)`}
                  </div>
                  <Input
                    type="url"
                    placeholder="https://..."
                    value={slotUrl}
                    onChange={(e) =>
                      setImageSlots((prev) => {
                        const next = [...prev];
                        next[idx] = e.target.value;
                        return next;
                      })
                    }
                  />
                </div>
                <label className="inline-flex flex-1 sm:flex-none items-center justify-center h-8 px-2 rounded-md border border-[#E5E7EB] bg-white text-[11px] font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer shrink-0">
                  <Upload className="w-3 h-3 mr-1" />
                  {uploadingSlot === idx ? "..." : <>Up<span className="sm:hidden">load</span></>}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
                    className="hidden"
                    disabled={uploadingSlot !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleSlotUpload(idx, file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {slotUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setImageSlots((prev) => {
                        const next = [...prev];
                        next[idx] = "";
                        return next;
                      })
                    }
                    className="p-1 text-[#6B7280] hover:text-[#ED1F24] cursor-pointer"
                    aria-label={`Clear image ${idx + 1}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Weight, Dimensions & SEO */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Weight
            </label>
            <Input
              placeholder="e.g. 1.45 kg"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Length (cm)
            </label>
            <Input
              type="number"
              min={0}
              placeholder="30"
              value={dimLength}
              onChange={(e) => setDimLength(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Width (cm)
            </label>
            <Input
              type="number"
              min={0}
              placeholder="25"
              value={dimWidth}
              onChange={(e) => setDimWidth(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Height (cm)
            </label>
            <Input
              type="number"
              min={0}
              placeholder="20"
              value={dimHeight}
              onChange={(e) => setDimHeight(e.target.value)}
            />
          </div>
        </div>

        {/* Shipping: used when booking the courier */}
        <div>
          <p className="text-xs font-semibold text-[#111827] mb-1">Shipping (courier)</p>
          <p className="text-[11px] text-[#6B7280] mb-2">
            Packed weight and box size, used to book the courier. Leave empty to use the store&apos;s default package.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Packed weight (g)
              </label>
              <Input
                type="number"
                min={1}
                max={100000}
                step={1}
                placeholder="1500"
                value={shipGrams}
                onChange={(e) => setShipGrams(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Box length (cm)
              </label>
              <Input
                type="number"
                min={0.1}
                max={500}
                step={0.1}
                placeholder="35"
                value={boxLength}
                onChange={(e) => setBoxLength(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Box width (cm)
              </label>
              <Input
                type="number"
                min={0.1}
                max={500}
                step={0.1}
                placeholder="30"
                value={boxWidth}
                onChange={(e) => setBoxWidth(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Box height (cm)
              </label>
              <Input
                type="number"
                min={0.1}
                max={500}
                step={0.1}
                placeholder="25"
                value={boxHeight}
                onChange={(e) => setBoxHeight(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              SEO Title
            </label>
            <Input
              placeholder="Optional SEO meta title"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              SEO Description
            </label>
            <Input
              placeholder="Optional SEO meta description"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
            />
          </div>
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
            <div key={idx} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
              <Input
                className="col-span-2 sm:col-span-1"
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
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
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
            <div className="sm:max-w-[180px]">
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
              <div className="hidden sm:grid grid-cols-12 gap-2 text-[11px] font-medium text-[#6B7280]">
                <span className="col-span-2">Size / Pack</span>
                <span className="col-span-2">Color</span>
                <span className="col-span-3">SKU</span>
                <span className="col-span-2">Price (₹)</span>
                <span className="col-span-2">Stock</span>
              </div>
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-2 items-center rounded-lg border border-[#E5E7EB] bg-white p-3 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <span className="sm:hidden text-xs font-semibold text-[#111111]">
                    Variant {idx + 1}
                  </span>
                  <label className="block sm:col-span-2">
                    <span className="block sm:hidden text-xs font-medium text-[#374151] mb-1">Size / Pack</span>
                    <Input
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
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block sm:hidden text-xs font-medium text-[#374151] mb-1">Color</span>
                    <Input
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
                  </label>
                  <label className="block sm:col-span-3">
                    <span className="block sm:hidden text-xs font-medium text-[#374151] mb-1">SKU</span>
                    <Input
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
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block sm:hidden text-xs font-medium text-[#374151] mb-1">Price (₹)</span>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="Price"
                      title="Leave empty to use the product price"
                      value={v.price ?? ""}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  price:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                }
                              : item
                          )
                        )
                      }
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block sm:hidden text-xs font-medium text-[#374151] mb-1">Stock</span>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={v.stock || ""}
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
                  </label>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove variant ${idx + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      <span className="sm:hidden text-red-600">Remove</span>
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
                : status === "Active"
                  ? "Create & Publish"
                  : "Create Product"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
