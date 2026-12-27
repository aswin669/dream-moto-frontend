"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ErrorBanner, errorText, Field } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminList } from "@/components/admin/useAdminList";
import { useConfirm } from "@/components/admin/useConfirm";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  createAdminBanner,
  deleteAdminBanner,
  listAdminBanners,
  updateAdminBanner,
  type StoreBanner,
} from "@/lib/marketingApi";
import { uploadAdminMedia } from "@/lib/uploadApi";
import { storefrontLabel, type CategoryStore } from "@/types/category";

const EMPTY = { title: "", subtitle: "", desktopImage: "", mobileImage: "", linkUrl: "", sortOrder: "1" };

/** A picture: choose a file, or paste its address. */
function ImageField({
  label,
  hint,
  value,
  onChange,
  onError,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (url: string) => void;
  onError: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange((await uploadAdminMedia(file)).url);
    } catch (err) {
      onError(errorText(err, "The image could not be uploaded."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Field label={label} hint={busy ? "Uploading…" : hint}>
      <div className="flex items-center gap-2">
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />
        <label className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-lg border border-[#E5E7EB] px-3 text-sm font-medium hover:bg-[#F3F4F6]">
          Upload
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {value && <img src={value} alt="" className="h-9 w-14 shrink-0 rounded border border-[#E5E7EB] object-cover" />}
      </div>
    </Field>
  );
}

/** Pictures in the big banner at the top of a store's home page. */
export default function AdminBannersPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, brandOptions, can } = useAdminBrand();
  const canWrite = can("marketing.write");
  const { ask, dialog } = useConfirm();
  const stores = brandOptions.map((o) => o.value).filter((v): v is CategoryStore => v !== "all");
  const [store, setStore] = useState<CategoryStore>("dream-moto");
  useEffect(() => {
    if (storeQuery) setStore(storeQuery);
  }, [storeQuery]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => listAdminBanners(storeQuery), [storeQuery]);
  const { rows, loading, error, reload } = useAdminList<StoreBanner>(load, "Could not load banners.");
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const act = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      notify(done);
      await reload();
      return true;
    } catch (err) {
      notify(errorText(err, "Could not save the banner."), "error");
      return false;
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await act(
      () =>
        createAdminBanner({
          store,
          title: form.title.trim(),
          subtitle: form.subtitle.trim() || undefined,
          desktopImage: form.desktopImage.trim(),
          mobileImage: form.mobileImage.trim() || undefined,
          linkUrl: form.linkUrl.trim() || undefined,
          sortOrder: Number(form.sortOrder) || 1,
          isActive: true,
        }),
      "Banner added."
    );
    if (ok) setForm(EMPTY);
    setSaving(false);
  };

  const columns: ColumnDef<StoreBanner>[] = [
    {
      key: "banner",
      header: "Banner",
      render: (b) => (
        <span className="flex items-center gap-3">
          <img src={b.desktopImage} alt="" className="h-10 w-16 shrink-0 rounded border border-[#E5E7EB] object-cover" />
          <span className="text-sm font-semibold">{b.title}</span>
        </span>
      ),
    },
    { key: "store", header: "Store", render: (b) => <span className="text-xs">{storefrontLabel(b.store)}</span> },
    { key: "order", header: "Position", render: (b) => <span className="text-sm tabular-nums">{b.sortOrder ?? 1}</span> },
    { key: "status", header: "Status", render: (b) => <StatusBadge status={b.isActive ?? true ? "Active" : "Inactive"} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (b) =>
        canWrite && (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              onClick={() =>
                act(() => updateAdminBanner(b.id, { isActive: !(b.isActive ?? true) }), b.isActive ?? true ? "Banner hidden." : "Banner shown.")
              }
            >
              {b.isActive ?? true ? "Hide" : "Show"}
            </Button>
            <Button
              size="sm"
              className="text-red-600"
              onClick={() =>
                ask({
                  title: `Delete "${b.title}"?`,
                  description: "To only take it off the home page, hide it instead.",
                  onConfirm: () => void act(() => deleteAdminBanner(b.id), "Banner deleted."),
                })
              }
            >
              Delete
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <p className="text-sm text-[#6B7280]">Banners fill the big picture area at the top of the Dream Moto and Decore Dreams home pages.</p>
      {canWrite && (
        <Card className="p-4 sm:p-5">
          <form onSubmit={create} className="space-y-4">
            <h2 className="text-sm font-semibold">Add a banner</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <Field label="Store">
                <Select value={store} disabled={!!storeQuery} onChange={(e) => setStore(e.target.value as CategoryStore)}>
                  {stores.map((s) => (
                    <option key={s} value={s}>
                      {storefrontLabel(s)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Title *">
                <Input required maxLength={120} value={form.title} onChange={(e) => set("title")(e.target.value)} />
              </Field>
              <Field label="Text under the title">
                <Input maxLength={200} value={form.subtitle} onChange={(e) => set("subtitle")(e.target.value)} />
              </Field>
              <ImageField label="Picture *" hint="Wide, at least 1600 px" value={form.desktopImage} onChange={set("desktopImage")} onError={(t) => notify(t, "error")} />
              <ImageField label="Picture for phones" hint="Tall; blank uses the wide one" value={form.mobileImage} onChange={set("mobileImage")} onError={(t) => notify(t, "error")} />
              <Field label="Opens" hint="Blank opens the shop">
                <Input value={form.linkUrl} onChange={(e) => set("linkUrl")(e.target.value)} placeholder="#/shop" />
              </Field>
              <Field label="Position" hint="1 comes first">
                <Input type="number" min={1} value={form.sortOrder} onChange={(e) => set("sortOrder")(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" variant="primary" disabled={saving || !form.desktopImage.trim()}>
              {saving ? "Adding…" : "Add banner"}
            </Button>
          </form>
        </Card>
      )}
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(b) => b.id}
        pageSize={15}
        loading={loading}
        emptyTitle="No banners"
        emptyDescription="Without a banner the store shows its own designed picture."
      />
      {dialog}
    </div>
  );
}
