"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Eye,
  IndianRupee,
  PauseCircle,
  RotateCcw,
  Search,
} from "lucide-react";
import { CommissionDetailsDialog } from "@/components/admin/CommissionDetailsDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, ConfirmDialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { formatINR } from "@/lib/utils";
import type { Commission } from "@/types/affiliate";

export default function CommissionManagementPage() {
  const { commissions, influencers, updateCommissionStatus, globalSearch } = useAffiliateStore();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selected, setSelected] = useState<Commission | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    commission: Commission;
    type: "Approved" | "On Hold" | "Reversed";
  } | null>(null);
  const [reversalReason, setReversalReason] = useState("");

  const infMap = useMemo(
    () => Object.fromEntries(influencers.map((i) => [i.id, i])),
    [influencers]
  );

  const totals = useMemo(() => {
    const sumBy = (status: string) =>
      commissions
        .filter((c) => c.status === status)
        .reduce((s, c) => s + c.commissionAmount, 0);
    const pending = sumBy("Pending") + sumBy("On Hold");
    const approved = sumBy("Approved");
    const paid = sumBy("Paid");
    const reversed = sumBy("Reversed");
    return {
      total: pending + approved + paid,
      pending,
      approved,
      paid,
      reversed,
    };
  }, [commissions]);

  const q = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return commissions.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (!q) return true;
      const infName = infMap[c.influencerId]?.name.toLowerCase() || "";
      return (
        c.id.toLowerCase().includes(q) ||
        c.orderNumber.toLowerCase().includes(q) ||
        infName.includes(q)
      );
    });
  }, [commissions, statusFilter, q, infMap]);

  const openConfirm = (commission: Commission, type: "Approved" | "On Hold" | "Reversed") => {
    setReversalReason("");
    setConfirmAction({ commission, type });
  };

  const executeConfirm = () => {
    if (!confirmAction) return;
    updateCommissionStatus(
      confirmAction.commission.id,
      confirmAction.type,
      confirmAction.type === "Reversed" ? reversalReason.trim() : undefined
    );
    setConfirmAction(null);
    setSelected(null);
  };

  const columns: ColumnDef<Commission>[] = [
    {
      key: "id",
      header: "Commission ID",
      render: (row) => <span className="font-mono text-xs font-semibold">{row.id}</span>,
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
      key: "orderNumber",
      header: "Order #",
      render: (row) => (
        <div>
          <div className="font-mono text-xs font-medium">{row.orderNumber}</div>
          <div className="text-[11px] text-[#6B7280]">{row.storefront}</div>
        </div>
      ),
    },
    {
      key: "orderAmount",
      header: "Order Amount",
      align: "right",
      sortable: true,
      sortValue: (row) => row.orderAmount,
      render: (row) => <span className="tabular-nums">{formatINR(row.orderAmount)}</span>,
    },
    {
      key: "rate",
      header: "Rate",
      align: "right",
      render: (row) => <span className="tabular-nums text-[#6B7280]">{row.commissionRate}%</span>,
    },
    {
      key: "commissionAmount",
      header: "Commission",
      align: "right",
      sortable: true,
      sortValue: (row) => row.commissionAmount,
      render: (row) => (
        <span className="font-semibold text-[#111111] tabular-nums">
          {formatINR(row.commissionAmount)}
        </span>
      ),
    },
    {
      key: "createdDate",
      header: "Created Date",
      sortable: true,
      sortValue: (row) => row.createdDate,
      render: (row) => <span className="text-xs text-[#6B7280] tabular-nums">{row.createdDate}</span>,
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
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={() => setSelected(row)}>
            <Eye className="w-3.5 h-3.5" />
            Details
          </Button>
          {row.status === "Pending" && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => openConfirm(row, "Approved")}
              title="Approve commission"
            >
              Approve
            </Button>
          )}
          {(row.status === "Pending" || row.status === "Approved") && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openConfirm(row, "On Hold")}
              title="Put on hold"
            >
              Hold
            </Button>
          )}
          {row.status !== "Reversed" && row.status !== "Paid" && (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => openConfirm(row, "Reversed")}
              title="Reverse commission"
            >
              Reverse
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Commission"
          value={formatINR(totals.total)}
          icon={IndianRupee}
          subtitle="Active ledger"
          highlight
        />
        <StatCard
          title="Pending"
          value={formatINR(totals.pending)}
          icon={Clock}
          subtitle="Pending + On Hold"
        />
        <StatCard
          title="Approved"
          value={formatINR(totals.approved)}
          icon={CheckCircle2}
          subtitle="Eligible for payout"
        />
        <StatCard
          title="Paid"
          value={formatINR(totals.paid)}
          icon={IndianRupee}
          subtitle="Settled"
        />
        <StatCard
          title="Reversed"
          value={formatINR(totals.reversed)}
          icon={RotateCcw}
          subtitle="Cancelled / Returned"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Commission ID, Order #, Influencer..."
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-44"
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Paid">Paid</option>
          <option value="On Hold">On Hold</option>
          <option value="Reversed">Reversed</option>
        </Select>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="No commissions found"
        emptyDescription="No commission entries match the selected filter."
      />

      <CommissionDetailsDialog
        commission={selected}
        influencer={selected ? infMap[selected.influencerId] : undefined}
        onClose={() => setSelected(null)}
        onApprove={(c) => openConfirm(c, "Approved")}
        onHold={(c) => openConfirm(c, "On Hold")}
        onReverse={(c) => openConfirm(c, "Reversed")}
      />

      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirm}
        title={
          confirmAction?.type === "Approved"
            ? `Approve ${confirmAction.commission.id}?`
            : confirmAction?.type === "On Hold"
            ? `Put ${confirmAction.commission.id} On Hold?`
            : `Reverse ${confirmAction?.commission.id}?`
        }
        description={
          confirmAction?.type === "Approved"
            ? `This will approve ${formatINR(confirmAction.commission.commissionAmount)} for payout eligibility.`
            : confirmAction?.type === "On Hold"
            ? "This commission will be excluded from payout batches until reviewed."
            : "Reversing deducts this commission permanently. Please enter a mandatory audit reason."
        }
        confirmLabel={
          confirmAction?.type === "Approved"
            ? "Confirm Approval"
            : confirmAction?.type === "On Hold"
            ? "Put On Hold"
            : "Confirm Reversal"
        }
        confirmVariant={confirmAction?.type === "Reversed" ? "danger" : "primary"}
        confirmDisabled={
          confirmAction?.type === "Reversed" && reversalReason.trim().length < 5
        }
      >
        {confirmAction?.type === "Reversed" && (
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Reversal Reason (Required) *
            </label>
            <Textarea
              rows={3}
              required
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="e.g. Order returned by customer / Coupon policy violation..."
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
