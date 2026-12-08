"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Download,
  Eye,
  Plus,
  Search,
  UserPlus,
} from "lucide-react";
import { AddInfluencerDialog } from "@/components/admin/AddInfluencerDialog";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Input, Select } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { exportToCsv, formatINR, formatNumber } from "@/lib/utils";
import type { Influencer } from "@/types/affiliate";

export default function InfluencersListPage() {
  const { influencers, globalSearch, notify } = useAffiliateStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Influencer | null>(null);

  const combinedQuery = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return influencers.filter((inf) => {
      if (statusFilter !== "All" && inf.status !== statusFilter) return false;
      if (!combinedQuery) return true;
      return (
        inf.name.toLowerCase().includes(combinedQuery) ||
        inf.email.toLowerCase().includes(combinedQuery) ||
        inf.referralCode.toLowerCase().includes(combinedQuery) ||
        inf.niche.toLowerCase().includes(combinedQuery)
      );
    });
  }, [influencers, statusFilter, combinedQuery]);

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code);
    notify(`Copied referral code ${code}`);
  };

  const handleExportCsv = () => {
    exportToCsv(
      "dzone-influencers.csv",
      [
        "Name",
        "Email",
        "Phone",
        "Referral Code",
        "Clicks",
        "Orders",
        "Revenue (INR)",
        "Commission Rate (%)",
        "Total Commission (INR)",
        "Status",
      ],
      filtered.map((i) => [
        i.name,
        i.email,
        i.phone,
        i.referralCode,
        i.referralClicks,
        i.ordersCount,
        i.revenueGenerated,
        i.commissionRate,
        Math.round(i.revenueGenerated * (i.commissionRate / 100)),
        i.status,
      ])
    );
    notify(`Exported ${filtered.length} influencers to CSV.`);
  };

  const columns: ColumnDef<Influencer>[] = [
    {
      key: "name",
      header: "Influencer",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <Link
          href={`/admin/influencers/${row.id}`}
          className="flex items-center gap-3 group"
        >
          <img
            src={row.avatar}
            alt={row.name}
            className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB] shrink-0"
          />
          <div>
            <div className="font-medium text-[#111111] group-hover:text-[#ED1F24] transition-colors">
              {row.name}
            </div>
            <div className="text-xs text-[#6B7280]">{row.city}</div>
          </div>
        </Link>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (row) => <span className="text-xs text-[#4B5563]">{row.email}</span>,
    },
    {
      key: "referralCode",
      header: "Referral Code",
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <span className="font-mono text-xs bg-[#F3F4F6] px-2 py-0.5 rounded border border-[#E5E7EB] text-[#111111]">
            {row.referralCode}
          </span>
          <button
            type="button"
            onClick={(e) => handleCopyCode(e, row.referralCode)}
            className="p-1 rounded text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] cursor-pointer"
            title="Copy referral code"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: "clicks",
      header: "Clicks",
      align: "right",
      sortable: true,
      sortValue: (row) => row.referralClicks,
      render: (row) => <span className="tabular-nums">{formatNumber(row.referralClicks)}</span>,
    },
    {
      key: "orders",
      header: "Orders",
      align: "right",
      sortable: true,
      sortValue: (row) => row.ordersCount,
      render: (row) => <span className="tabular-nums">{formatNumber(row.ordersCount)}</span>,
    },
    {
      key: "revenue",
      header: "Revenue",
      align: "right",
      sortable: true,
      sortValue: (row) => row.revenueGenerated,
      render: (row) => (
        <span className="font-semibold tabular-nums">{formatINR(row.revenueGenerated)}</span>
      ),
    },
    {
      key: "rate",
      header: "Rate",
      align: "right",
      render: (row) => <span className="tabular-nums text-[#4B5563]">{row.commissionRate}%</span>,
    },
    {
      key: "commission",
      header: "Total Commission",
      align: "right",
      sortable: true,
      sortValue: (row) => Math.round(row.revenueGenerated * (row.commissionRate / 100)),
      render: (row) => (
        <span className="font-medium text-[#ED1F24] tabular-nums">
          {formatINR(Math.round(row.revenueGenerated * (row.commissionRate / 100)))}
        </span>
      ),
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
        <div className="inline-flex items-center gap-1.5">
          <Link href={`/admin/influencers/${row.id}`}>
            <Button size="sm" variant="outline">
              <Eye className="w-3.5 h-3.5" />
              View
            </Button>
          </Link>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(row);
              setDialogOpen(true);
            }}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, referral code..."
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
            <option value="Suspended">Suspended</option>
          </Select>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <UserPlus className="w-4 h-4" />
            Add Influencer
          </Button>
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="No influencers match your filters"
        emptyDescription="Clear the search query or add a new creator partner."
      />

      <AddInfluencerDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editing={editing}
      />
    </div>
  );
}
