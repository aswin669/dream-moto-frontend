"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  IndianRupee,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { PayoutDialog } from "@/components/admin/PayoutDialog";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, ConfirmDialog, Input, Select } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { exportToCsv, formatINR, formatNumber } from "@/lib/utils";
import type { Payout } from "@/types/affiliate";

export default function PayoutManagementPage() {
  const { payouts, influencers, completePayout, globalSearch, notify } = useAffiliateStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingToComplete, setPendingToComplete] = useState<Payout | null>(null);
  const [utrInput, setUtrInput] = useState("");

  const infMap = useMemo(
    () => Object.fromEntries(influencers.map((i) => [i.id, i])),
    [influencers]
  );

  const summary = useMemo(() => {
    const totalPayouts = payouts.length;
    const pendingCount = payouts.filter((p) => p.status === "Pending").length;
    const completedCount = payouts.filter((p) => p.status === "Completed").length;
    const totalAmountPaid = payouts
      .filter((p) => p.status === "Completed")
      .reduce((s, p) => s + p.totalAmount, 0);
    return { totalPayouts, pendingCount, completedCount, totalAmountPaid };
  }, [payouts]);

  const q = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return payouts.filter((p) => {
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (!q) return true;
      const infName = infMap[p.influencerId]?.name.toLowerCase() || "";
      return (
        p.reference.toLowerCase().includes(q) ||
        p.paymentReference.toLowerCase().includes(q) ||
        infName.includes(q)
      );
    });
  }, [payouts, statusFilter, q, infMap]);

  const handleDownloadReport = () => {
    exportToCsv(
      "dzone-payouts-report.csv",
      [
        "Payout Reference",
        "Influencer",
        "Commissions Count",
        "Total Amount (INR)",
        "Payment Method",
        "Payment Reference (UTR)",
        "Payout Date",
        "Status",
      ],
      filtered.map((p) => [
        p.reference,
        infMap[p.influencerId]?.name || "Unknown",
        p.commissionIds.length,
        p.totalAmount,
        p.paymentMethod,
        p.paymentReference,
        p.payoutDate,
        p.status,
      ])
    );
    notify("Downloaded payout history CSV report.");
  };

  const columns: ColumnDef<Payout>[] = [
    {
      key: "reference",
      header: "Payout Reference",
      render: (row) => <span className="font-mono text-xs font-semibold">{row.reference}</span>,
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
      key: "commissions",
      header: "Commissions",
      align: "center",
      render: (row) => (
        <span className="tabular-nums text-xs font-medium">
          {row.commissionIds.length || 1}
        </span>
      ),
    },
    {
      key: "totalAmount",
      header: "Total Amount",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalAmount,
      render: (row) => (
        <span className="font-semibold text-[#111111] tabular-nums">
          {formatINR(row.totalAmount)}
        </span>
      ),
    },
    {
      key: "paymentMethod",
      header: "Payment Method",
      render: (row) => <span className="text-xs">{row.paymentMethod}</span>,
    },
    {
      key: "paymentReference",
      header: "Payment Reference",
      render: (row) => (
        <span className="font-mono text-xs text-[#4B5563]">{row.paymentReference}</span>
      ),
    },
    {
      key: "payoutDate",
      header: "Payout Date",
      sortable: true,
      sortValue: (row) => row.payoutDate,
      render: (row) => <span className="text-xs text-[#6B7280] tabular-nums">{row.payoutDate}</span>,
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
        row.status === "Pending" ? (
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setUtrInput("");
              setPendingToComplete(row);
            }}
          >
            Mark as Paid
          </Button>
        ) : (
          <span className="text-xs text-[#6B7280]">Settled</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Payouts"
          value={formatNumber(summary.totalPayouts)}
          icon={Wallet}
          subtitle="All settlement batches"
        />
        <StatCard
          title="Pending Payouts"
          value={formatNumber(summary.pendingCount)}
          icon={Clock}
          subtitle="Awaiting UTR confirmation"
        />
        <StatCard
          title="Completed Payouts"
          value={formatNumber(summary.completedCount)}
          icon={CheckCircle2}
          subtitle="Settled via UPI / NEFT"
        />
        <StatCard
          title="Total Amount Paid"
          value={formatINR(summary.totalAmountPaid)}
          icon={IndianRupee}
          subtitle="Manual admin settlements"
          highlight
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Payout Ref, UTR, Influencer..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-40"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
          </Select>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={handleDownloadReport}>
            <Download className="w-4 h-4" />
            Download Report
          </Button>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Payout
          </Button>
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="No payouts recorded"
        emptyDescription="Create a manual payout batch from approved commissions."
      />

      <PayoutDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <ConfirmDialog
        open={!!pendingToComplete}
        onClose={() => setPendingToComplete(null)}
        onConfirm={() => {
          if (!pendingToComplete) return;
          completePayout(pendingToComplete.id, utrInput);
          setPendingToComplete(null);
        }}
        title={`Mark ${pendingToComplete?.reference} as Completed?`}
        description={`Confirm that ${formatINR(pendingToComplete?.totalAmount || 0)} has been manually transferred via ${pendingToComplete?.paymentMethod}.`}
        confirmLabel="Mark as Paid"
        confirmVariant="primary"
      >
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Payment Reference / UTR Number
          </label>
          <Input
            value={utrInput}
            onChange={(e) => setUtrInput(e.target.value)}
            placeholder="e.g. NEFT-ICIC2612080012"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
