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
import { createCategory, updateCategory } from "@/lib/categoriesApi";
import { uploadAdminMedia } from "@/lib/uploadApi";
import type {
  Category,
  CategoryPayload,
  CategoryStatus,
  CategoryStore,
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
  defaultStore = "dream-moto",
  onSaved,
  onAuthError,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Category | null;
  defaultStore?: CategoryStore;
  onSaved: (category: Category, isEdit: boolean) => void;
  onAuthError?: () => void;
}) {
  const [store, setStore] = useState<CategoryStore>(defaultStore);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [icon, setIcon] = useState("◒");
  const [image, setImage] = useState("");
  const [description, setDescription] = useState("");
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [subInput, setSubInput] = useState("");
  const [status, setStatus] = useState<CategoryStatus>("Active");
  const [sortOrder, setSortOrder] = useState("1");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setStore(editing.store);
      setName(editing.name);
      setSlug(editing.slug);
      setSlugEdited(true);
      setIcon(editing.icon || "");
      setImage(editing.image || "");
      setDescription(editing.description || "");
      setSubcategories(Array.isArray(editing.subcategories) ? editing.subcategories : []);
      setSubInput("");
      setStatus(editing.status);
      setSortOrder(String(editing.sortOrder ?? 1));
    } else {
      setStore(defaultStore);
      setName("");
      setSlug("");
      setSlugEdited(false);
      setIcon("◒");
      setImage("");
      setDescription("");
      setSubcategories([]);
      setSubInput("");
      setStatus("Active");
      setSortOrder("1");
    }
  }, [open, editing, defaultStore]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const pendingSubs = subInput.trim()
      ? subInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const finalSubcategories = Array.from(new Set([...subcategories, ...pendingSubs]));

    const payload: CategoryPayload = {
      store,
      name: name.trim(),
      slug: (slug.trim() || toSlug(name)).toLowerCase(),
      icon: icon.trim() || undefined,
      image: image.trim() || undefined,
      description: description.trim() || undefined,
      subcategories: finalSubcategories,
      status,
      sortOrder: Math.max(0, Number(sortOrder) || 0),
    };

    if (!payload.name || !payload.slug) {
      setError("Category name and slug are required.");
      return;
    }

    setSubmitting(true);
    try {
      const saved = editing
        ? await updateCategory(editing.id, payload)
        : await createCategory(payload);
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
      setError(err instanceof Error ? err.message : "Failed to save category.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "Edit Category" : "Add Category"}
      description={
        editing
          ? `Update ${editing.name} (${editing.store})`
          : "Create a new product category for Dream Moto or Dream Decore."
      }
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Store <span className="text-[#ED1F24]">*</span>
            </label>
            <Select
              value={store}
              onChange={(e) => setStore(e.target.value as CategoryStore)}
            >
              <option value="dream-moto">dream-moto</option>
              <option value="dream-decore">dream-decore</option>
            </Select>
          </div>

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
            Description
          </label>
          <Textarea
            rows={2}
            placeholder="Full face and modular riding helmets"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Subcategories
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
                : "Create Category"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
