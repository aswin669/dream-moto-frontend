"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { AddCouponDialog } from "@/components/admin/AddCouponDialog";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Input } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { listAffiliateCoupons, setAffiliateCouponActive } from "@/lib/adminAffiliateApi";
import { formatINR } from "@/lib/utils";
import type { AffiliateCoupon } from "@/types/affiliate";

function couponState(c: AffiliateCoupon): string {
  if (new Date(c.expiryDate).getTime() < Date.now()) return "Expired";
  if (c.pausedByInfluencer) return "On Hold";
  return c.isActive ? "Active" : "Inactive";
}

export default function InfluencerCouponsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const canWrite = can("influencers.write");
  const [rows, setRows] = useState<AffiliateCoupon[]>([]);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchDraft.trim()), 300);
    return () => clearTimeout(t);
  }, [searchDraft]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await listAffiliateCoupons({ search: search || undefined, store: storeQuery }));
    } catch (err) {
      setError(errorText(err, "Could not load coupons."));
    } finally {
      setLoading(false);
    }
  }, [search, storeQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (c: AffiliateCoupon) => {
    setBusy(c.id);
    try {
      const updated = await setAffiliateCouponActive(c.id, !c.isActive);
      setRows((prev) => prev.map((r) => (r.id === c.id ? updated : r)));
      notify(`${c.code} ${updated.isActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      notify(errorText(err, "Could not update the coupon."), "error");
    } finally {
      setBusy(null);
    }
  };

  const columns: ColumnDef<AffiliateCoupon>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => <span className="font-mono text-xs font-semibold text-[#111111]">{c.code}</span>,
    },
    {
      key: "influencer",
      header: "Influencer",
      render: (c) => (
        <Link href={`/admin/influencers/${c.influencerId}`} className="text-sm hover:text-[#ED1F24]">
          {c.influencerName}
        </Link>
      ),
    },
    {
      key: "discount",
      header: "Discount",
      render: (c) => (
        <span className="text-sm">
          {c.type === "PERCENTAGE" ? `${c.value}%` : formatINR(c.value)}
          {c.maxDiscount != null && <span className="text-xs text-[#6B7280]"> · max {formatINR(c.maxDiscount)}</span>}
          {c.minOrder > 0 && <span className="text-xs text-[#6B7280]"> · min {formatINR(c.minOrder)}</span>}
        </span>
      ),
    },
    { key: "store", header: "Storefront", render: (c) => <span className="text-xs">{storeLabel(c.store)}</span> },
    {
      key: "usage",
      header: "Used",
      align: "right",
      sortable: true,
      sortValue: (c) => c.usedCount,
      render: (c) => (
        <span className="tabular-nums text-sm">
          {c.usedCount}
          {c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
        </span>
      ),
    },
    { key: "expiry", header: "Expires", render: (c) => <span className="text-xs">{fmtDate(c.expiryDate)}</span> },
    {
      key: "status",
      header: "Status",
      render: (c) => (
        <span title={c.pausedByInfluencer ? "Paused because the influencer is not active" : undefined}>
          <StatusBadge status={couponState(c)} />
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (c) =>
        canWrite ? (
          <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => toggle(c)}>
            {c.isActive ? "Deactivate" : "Activate"}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search coupon code..."
            className="pl-9"
          />
        </div>
        {canWrite && (
          <Button variant="primary" onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4" />
            New Coupon
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(c) => c.id}
        pageSize={15}
        loading={loading}
        emptyTitle="No influencer coupons"
        emptyDescription="Create a coupon for an influencer to track their sales."
      />

      <AddCouponDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={() => void load()} />
    </div>
  );
}
