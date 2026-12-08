"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Plus, Power, Search } from "lucide-react";
import { AddCouponDialog } from "@/components/admin/AddCouponDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Input, Select } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { formatINR, formatNumber } from "@/lib/utils";
import type { AffiliateCoupon } from "@/types/affiliate";

export default function CouponManagementPage() {
  const { coupons, influencers, toggleCouponStatus, globalSearch, notify } = useAffiliateStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [addOpen, setAddOpen] = useState(false);

  const infMap = useMemo(
    () => Object.fromEntries(influencers.map((i) => [i.id, i])),
    [influencers]
  );

  const q = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return coupons.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (!q) return true;
      const infName = infMap[c.influencerId]?.name.toLowerCase() || "";
      return c.code.toLowerCase().includes(q) || infName.includes(q);
    });
  }, [coupons, statusFilter, q, infMap]);

  const columns: ColumnDef<AffiliateCoupon>[] = [
    {
      key: "code",
      header: "Coupon Code",
      sortable: true,
      sortValue: (row) => row.code,
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <span className="font-mono text-xs font-semibold bg-[#F3F4F6] px-2.5 py-1 rounded border border-[#E5E7EB]">
            {row.code}
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(row.code);
              notify(`Copied coupon ${row.code}`);
            }}
            className="p-1 rounded text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] cursor-pointer"
            title="Copy coupon code"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: "influencer",
      header: "Influencer",
      render: (row) => {
        const inf = infMap[row.influencerId];
        return inf ? (
          <Link
            href={`/admin/influencers/${inf.id}`}
            className="font-medium text-[#111111] hover:text-[#ED1F24]"
          >
            {inf.name}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      key: "discountType",
      header: "Discount Type",
      render: (row) => <span className="text-xs text-[#4B5563]">{row.discountType}</span>,
    },
    {
      key: "discountValue",
      header: "Discount Value",
      align: "right",
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {row.discountType === "Percentage"
            ? `${row.discountValue}%`
            : formatINR(row.discountValue)}
        </span>
      ),
    },
    {
      key: "usage",
      header: "Usage / Max",
      sortable: true,
      sortValue: (row) => row.usageCount,
      render: (row) => {
        const pct = Math.min(100, Math.round((row.usageCount / row.maxUsage) * 100));
        return (
          <div className="min-w-[120px]">
            <div className="flex justify-between text-xs tabular-nums mb-1">
              <span className="font-medium text-[#111111]">{formatNumber(row.usageCount)}</span>
              <span className="text-[#6B7280]">/ {formatNumber(row.maxUsage)}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
              <div
                className="h-full bg-[#111111] rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "startDate",
      header: "Start Date",
      render: (row) => <span className="text-xs text-[#6B7280] tabular-nums">{row.startDate}</span>,
    },
    {
      key: "expiryDate",
      header: "Expiry Date",
      render: (row) => <span className="text-xs text-[#6B7280] tabular-nums">{row.expiryDate}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) =>
        row.status !== "Expired" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => toggleCouponStatus(row.id)}
          >
            <Power className="w-3.5 h-3.5" />
            {row.status === "Active" ? "Deactivate" : "Activate"}
          </Button>
        ) : (
          <span className="text-xs text-[#9CA3AF]">Expired</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coupon code or influencer..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-40"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Expired">Expired</option>
          </Select>
        </div>

        <Button variant="primary" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" />
          Add Coupon
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="No coupons found"
        emptyDescription="Create a new affiliate coupon code to start tracking redemptions."
      />

      <AddCouponDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
