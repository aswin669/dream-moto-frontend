"use client";

import React, { useEffect, useState } from "react";
import { Plus, Upload, X } from "lucide-react";
import {
  Button,
  Dialog,
  Input,
  Select,
  Textarea,
} from "@/components/admin/ui/primitives";
import {
  CategoryApiError,
  createCategory,
  createSubcategory,
  updateCategory,
} from "@/lib/categoriesApi";
import { uploadAdminMedia } from "@/lib/uploadApi";
import {
  STOREFRONT_OPTIONS,
  storefrontLabel,
  storesOf,
  type Category,
  type CategoryPayload,
  type CategoryStatus,
  type CategoryStore,
  type CategoryStoreImpact,
} from "@/types/category";

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function CategoryFormDialog({
  open,
  onClose,
  editing,
  parentCategory,
  defaultStore,
  onSaved,
  onAuthError,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Category | null;
  /** Set to create a new subcategory under this category. */
  parentCategory?: Category | null;
  defaultStore?: CategoryStore;
  onSaved: (category: Category, isEdit: boolean) => void;
  onAuthError?: () => void;
}) {
  // Subcategories inherit storefronts and cannot nest further.
  const isSubcategory = Boolean(editing?.parentId) || (!editing && Boolean(parentCategory));
  const [stores, setStores] = useState<CategoryStore[]>(defaultStore ? [defaultStore] : []);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  // Set when the server asks to confirm removing storefronts (409).
  const [pendingImpacts, setPendingImpacts] = useState<CategoryStoreImpact[] | null>(
    null
  );
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [icon, setIcon] = useState("◒");
  const [image, setImage] = useState("");
  const [bannerImage, setBannerImage] = useState("");
  const [description, setDescription] = useState("");
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [subInput, setSubInput] = useState("");
  const [status, setStatus] = useState<CategoryStatus>("Active");
  const [isVisible, setIsVisible] = useState(true);
  const [sortOrder, setSortOrder] = useState("1");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPendingImpacts(null);
    if (editing) {
      setStores(storesOf(editing));
      setSeoTitle(editing.seoTitle || "");
      setSeoDescription(editing.seoDescription || "");
      setName(editing.name);
      setSlug(editing.slug);
      setSlugEdited(true);
      setIcon(editing.icon || "");
      setImage(editing.image || "");
      setBannerImage(editing.bannerImage || "");
      setDescription(editing.description || "");
      setSubcategories(Array.isArray(editing.subcategories) ? editing.subcategories : []);
      setSubInput("");
      setStatus(editing.status);
      setIsVisible(editing.isVisible ?? true);
      setSortOrder(String(editing.sortOrder ?? 1));
    } else {
      setStores(parentCategory ? storesOf(parentCategory) : defaultStore ? [defaultStore] : []);
      setSeoTitle("");
      setSeoDescription("");
      setName("");
      setSlug("");
      setSlugEdited(false);
      setIcon("◒");
      setImage("");
      setBannerImage("");
      setDescription("");
      setSubcategories([]);
      setSubInput("");
      setStatus("Active");
      setIsVisible(true);
      setSortOrder("1");
    }
  }, [open, editing, defaultStore, parentCategory]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !editing) {
      setSlug(toSlug(val));
    }
  };

  const addSubcategoriesFromText = (raw: string) => {
    const items = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    setSubcategories((prev) => {
      const existing = new Set(prev.map((x) => x.toLowerCase()));
      const next = [...prev];
      for (const item of items) {
        if (!existing.has(item.toLowerCase())) {
          existing.add(item.toLowerCase());
          next.push(item);
        }
      }
      return next;
    });
    setSubInput("");
  };

  const handleSubKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSubcategoriesFromText(subInput);
    }
  };

  const removeSubcategory = (target: string) => {
    setSubcategories((prev) => prev.filter((item) => item !== target));
  };

  const handleSubmit = async (
    e: React.FormEvent | null,
    confirmStoreRemoval = false
  ) => {
    e?.preventDefault();
    setError(null);

    const pendingSubs = subInput.trim()
      ? subInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const finalSubcategories = Array.from(new Set([...subcategories, ...pendingSubs]));

    if (!isSubcategory && stores.length === 0) {
      setError("Please select at least one storefront.");
      return;
    }

    const payload: CategoryPayload = {
      stores,
      store: stores[0],
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      name: name.trim(),
      slug: (slug.trim() || toSlug(name)).toLowerCase(),
      icon: icon.trim() || undefined,
      image: image.trim() || undefined,
      bannerImage: bannerImage.trim() || undefined,
      description: description.trim() || undefined,
      subcategories: finalSubcategories,
      status,
      isVisible,
      sortOrder: Math.max(0, Number(sortOrder) || 0),
    };

    if (!payload.name || !payload.slug) {
      setError("Category name and slug are required.");
      return;
    }

    setSubmitting(true);
    try {
      let saved: Category;
      if (isSubcategory) {
        // Storefronts are inherited and there is no deeper nesting, so the
        // server rejects stores/subcategories on a subcategory.
        const {
          stores: _stores,
          store: _store,
          subcategories: _subs,
          ...subPayload
        } = payload;
        void _stores;
        void _store;
        void _subs;
        saved = editing
          ? await updateCategory(editing.id, subPayload)
          : await createSubcategory(parentCategory!.id, {
              name: subPayload.name,
              slug: subPayload.slug,
              image: subPayload.image ?? null,
              description: subPayload.description ?? null,
              status: subPayload.status,
              isVisible: subPayload.isVisible,
              sortOrder: subPayload.sortOrder,
            });
      } else {
        saved = editing
          ? await updateCategory(editing.id, {
              ...payload,
              ...(confirmStoreRemoval ? { confirmStoreRemoval: true } : {}),
            })
          : await createCategory(payload);
      }
      setPendingImpacts(null);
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
      const impacts =
        err instanceof CategoryApiError && err.status === 409
          ? (err.details?.impacts as CategoryStoreImpact[] | undefined)
          : undefined;
      if (impacts && impacts.length > 0) {
        setPendingImpacts(impacts);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to save category.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        isSubcategory
          ? editing
            ? "Edit Subcategory"
            : `Add Subcategory to ${parentCategory?.name ?? ""}`
          : editing
            ? "Edit Category"
            : "Add Category"
      }
      description={
        editing
          ? `Update ${editing.name} (${storesOf(editing).map(storefrontLabel).join(", ")})`
          : isSubcategory
            ? "Subcategories appear on the same storefronts as their parent category."
            : "Create a category and choose which storefronts show it."
      }
      maxWidth="max-w-xl"
    >
      <form onSubmit={(e) => handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {pendingImpacts && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-3 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">
              Removing a storefront hides this category&apos;s products there.
              Products are not deleted.
            </p>
            <ul className="space-y-1">
              {pendingImpacts.map((impact) => (
                <li key={impact.store}>
                  <strong>{storefrontLabel(impact.store)}:</strong>{" "}
                  {impact.productsAffected} product
                  {impact.productsAffected === 1 ? "" : "s"} will be removed from
                  this storefront
                  {impact.publishedOnlyOnThisStore > 0 && (
                    <>
                      ,{" "}
                      <span className="text-red-700 font-semibold">
                        {impact.publishedOnlyOnThisStore} published product
                        {impact.publishedOnlyOnThisStore === 1 ? "" : "s"} will
                        then be on no storefront
                      </span>
                    </>
                  )}
                  {impact.sample.length > 0 && (
                    <span className="text-amber-800">
                      {" "}
                      (e.g. {impact.sample.slice(0, 3).map((s) => s.name).join(", ")})
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPendingImpacts(null)}
                disabled={submitting}
              >
                Keep storefronts
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleSubmit(null, true)}
                disabled={submitting}
              >
                Remove storefront anyway
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isSubcategory ? (
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1.5">
                Storefronts
              </label>
              <p className="text-xs text-[#6B7280] pt-1">
                Inherited from the parent category:{" "}
                <span className="font-medium text-[#111111]">
                  {stores.map(storefrontLabel).join(", ") || "none"}
                </span>
              </p>
            </div>
          ) : (
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
              Storefront Visibility <span className="text-[#ED1F24]">*</span>
            </label>
            <div className="flex flex-wrap gap-3 pt-1">
              {STOREFRONT_OPTIONS.map((opt) => {
                const checked = stores.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setStores((prev) =>
                          prev.includes(opt.value)
                            ? prev.filter((s) => s !== opt.value)
                            : [...prev, opt.value]
                        )
                      }
                      className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
                    />
                    {opt.label}
                  </label>
                );
              })}
            </div>
          </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Status
              </label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as CategoryStatus)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="rounded border-[#D1D5DB] text-[#ED1F24] focus:ring-[#ED1F24]"
                />
                Visible on Storefront
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Name <span className="text-[#ED1F24]">*</span>
            </label>
            <Input
              required
              placeholder="e.g. Helmets"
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
              placeholder="e.g. helmets"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value);
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Icon
            </label>
            <Input
              placeholder="◒"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Sort Order
            </label>
            <Input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>

          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Image URL
            </label>
            <div className="flex gap-1.5">
              <Input
                type="url"
                placeholder="https://..."
                value={image}
                onChange={(e) => setImage(e.target.value)}
              />
              <label className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5 mr-1" />
                {uploadingImage ? "..." : "Upload"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
                  className="hidden"
                  disabled={uploadingImage}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingImage(true);
                    setError(null);
                    try {
                      const uploaded = await uploadAdminMedia(file);
                      setImage(uploaded.url);
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : "Image upload failed."
                      );
                    } finally {
                      setUploadingImage(false);
                      e.target.value = "";
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Banner Image URL
          </label>
          <div className="flex gap-1.5">
            <Input
              type="url"
              placeholder="https://... (optional category banner)"
              value={bannerImage}
              onChange={(e) => setBannerImage(e.target.value)}
            />
            <label className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 mr-1" />
              {uploadingBanner ? "..." : "Upload"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
                className="hidden"
                disabled={uploadingBanner}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingBanner(true);
                  setError(null);
                  try {
                    const uploaded = await uploadAdminMedia(file);
                    setBannerImage(uploaded.url);
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : "Banner upload failed."
                    );
                  } finally {
                    setUploadingBanner(false);
                    e.target.value = "";
                  }
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Description
          </label>
          <Textarea
            rows={2}
            placeholder="Full face and modular riding helmets"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              SEO Title
            </label>
            <Input
              placeholder="Optional meta title"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              SEO Description
            </label>
            <Input
              placeholder="Optional meta description"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
            />
          </div>
        </div>

        {!isSubcategory && (
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Subcategories
            <span className="font-normal text-[#6B7280] ml-2">
              Rename or edit them from the category list
            </span>
          </label>
          <div className="flex gap-2">
            <Input
              placeholder="Type subcategory and press Enter (e.g. Full Face)"
              value={subInput}
              onChange={(e) => setSubInput(e.target.value)}
              onKeyDown={handleSubKeyDown}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => addSubcategoriesFromText(subInput)}
              disabled={!subInput.trim()}
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </Button>
          </div>
          {subcategories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {subcategories.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#F3F4F6] text-[#111111] border border-[#E5E7EB]"
                >
                  {sub}
                  <button
                    type="button"
                    onClick={() => removeSubcategory(sub)}
                    className="text-[#6B7280] hover:text-[#ED1F24] cursor-pointer"
                    aria-label={`Remove ${sub}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
        )}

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
                : isSubcategory
                  ? "Create Subcategory"
                  : "Create Category"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
