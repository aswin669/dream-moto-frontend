"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AddCouponDialog } from "@/components/admin/AddCouponDialog";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/admin/ui/primitives";
import { useConfirm } from "@/components/admin/useConfirm";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { deleteAdminCoupon, listAdminCoupons, updateAdminCoupon, type StoreCoupon } from "@/lib/marketingApi";
import { formatINR } from "@/lib/utils";

function couponState(c: StoreCoupon): string {
  if (new Date(c.expiryDate).getTime() < Date.now()) return "Expired";
  if (c.usageLimit != null && (c.usedCount ?? 0) >= c.usageLimit) return "Used up";
  return c.isActive ? "Active" : "Inactive";
}

/** Coupons any customer can use. Influencers' coupons are listed, but managed under Influencers. */
export default function CouponsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, can, brandOptions } = useAdminBrand();
  const canWrite = can("marketing.write");
  const allStores = brandOptions.some((o) => o.value === "all");
  const [rows, setRows] = useState<StoreCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const { ask, dialog } = useConfirm();

  // Only the newest load may fill the table (the storefront can change mid-load).
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const list = await listAdminCoupons(storeQuery);
      if (seq === loadSeq.current) setRows(list);
    } catch (err) {
      if (seq === loadSeq.current) setError(errorText(err, "Could not load coupons."));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [storeQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (c: StoreCoupon, action: () => Promise<unknown>, done: string) => {
    setBusy(c.id);
    try {
      await action();
      notify(done);
      await load();
    } catch (err) {
      notify(errorText(err, "Could not update the coupon."), "error");
    } finally {
      setBusy(null);
    }
  };

  const columns: ColumnDef<StoreCoupon>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => <span className="font-mono text-xs font-semibold text-[#111111]">{c.code}</span>,
    },
    {
      key: "discount",
      header: "Discount",
      render: (c) => (
        <span className="text-sm">
          {c.type === "PERCENTAGE" ? `${c.value}%` : formatINR(c.value)}
          {c.maxDiscount != null && <span className="text-xs text-[#6B7280]"> · max {formatINR(c.maxDiscount)}</span>}
          {(c.minOrder ?? 0) > 0 && <span className="text-xs text-[#6B7280]"> · min {formatINR(c.minOrder ?? 0)}</span>}
        </span>
      ),
    },
    { key: "store", header: "Storefront", render: (c) => <span className="text-xs">{storeLabel(c.store)}</span> },
    {
      key: "usage",
      header: "Used",
      align: "right",
      render: (c) => (
        <span className="tabular-nums text-sm">
          {c.usedCount ?? 0}
          {c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
          <span className="block text-xs text-[#6B7280]">
            {c.perCustomerLimit ? `${c.perCustomerLimit} per customer` : "no limit per customer"}
          </span>
        </span>
      ),
    },
    { key: "expiry", header: "Expires", render: (c) => <span className="text-xs">{fmtDate(c.expiryDate)}</span> },
    { key: "status", header: "Status", render: (c) => <StatusBadge status={couponState(c)} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (c) => {
        if (c.influencerId) {
          return (
            <Link href={`/admin/influencers/${c.influencerId}`} className="text-xs text-[#6B7280] hover:text-[#ED1F24]">
              Influencer coupon
            </Link>
          );
        }
        // An all-storefront coupon belongs to admins of every storefront.
        if (!canWrite || (!c.store && !allStores)) return null;
        return (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy === c.id}
              onClick={() =>
                act(
                  c,
                  () => updateAdminCoupon(c.id, { isActive: !c.isActive }),
                  `${c.code} ${c.isActive ? "deactivated" : "activated"}.`
                )
              }
            >
              {c.isActive ? "Deactivate" : "Activate"}
            </Button>
            {/* A used coupon is kept: orders refer to it. */}
            {!c.usedCount && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy === c.id}
                onClick={() =>
                  ask({
                    title: `Delete coupon ${c.code}?`,
                    description: "Customers can no longer use this code.",
                    onConfirm: () => void act(c, () => deleteAdminCoupon(c.id), `${c.code} deleted.`),
                  })
                }
              >
                Delete
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">Codes any customer can use at checkout, on one storefront or all of them.</p>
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
        emptyTitle="No coupons"
        emptyDescription="Create a coupon for your customers."
      />

      {dialog}
      <AddCouponDialog open={dialogOpen} forEveryone onClose={() => setDialogOpen(false)} onSaved={() => void load()} />
    </div>
  );
}
