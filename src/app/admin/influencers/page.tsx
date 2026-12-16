"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Download, Eye, Search, UserPlus } from "lucide-react";
import { AddInfluencerDialog } from "@/components/admin/AddInfluencerDialog";
import { Avatar, ErrorBanner, Pager, errorText } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { listInfluencers, referralLink, type PageMeta } from "@/lib/adminAffiliateApi";
import { exportToCsv, formatINR, formatNumber } from "@/lib/utils";
import { label, type Influencer, type InfluencerStatus } from "@/types/affiliate";

const LIMIT = 20;
const EMPTY_META: PageMeta = { page: 1, limit: LIMIT, total: 0, totalPages: 1 };

const earned = (i: Influencer) =>
  (i.stats?.pending ?? 0) + (i.stats?.approved ?? 0) + (i.stats?.paid ?? 0);

export default function InfluencersListPage() {
  const { notify, globalSearch } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const canWrite = can("influencers.write");

  const [rows, setRows] = useState<Influencer[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | InfluencerStatus>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Influencer | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchDraft.trim() || globalSearch.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchDraft, globalSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listInfluencers({
        search: search || undefined,
        status: status || undefined,
        store: storeQuery,
        page,
        limit: LIMIT,
      });
      setRows(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(errorText(err, "Could not load influencers."));
    } finally {
      setLoading(false);
    }
  }, [search, status, storeQuery, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = (e: React.MouseEvent, text: string, what: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(text);
    notify(`Copied ${what}`);
  };

  const handleExportCsv = () => {
    exportToCsv(
      "influencers.csv",
      ["Name", "Email", "Phone", "Referral Code", "Clicks", "Orders", "Revenue (INR)", "Rate (%)", "Earned (INR)", "Status"],
      rows.map((i) => [
        i.name,
        i.email,
        i.phone ?? "",
        i.referralCode,
        i.stats?.clicks ?? 0,
        i.stats?.orders ?? 0,
        i.stats?.revenue ?? 0,
        i.commissionRate,
        earned(i),
        label(i.status),
      ])
    );
    notify(`Exported ${rows.length} influencers.`);
  };

  const columns: ColumnDef<Influencer>[] = [
    {
      key: "name",
      header: "Influencer",
      render: (row) => (
        <Link href={`/admin/influencers/${row.id}`} className="flex items-center gap-3 group">
          <Avatar name={row.name} src={row.avatar} />
          <div>
            <div className="font-medium text-[#111111] group-hover:text-[#ED1F24] transition-colors">{row.name}</div>
            <div className="text-xs text-[#6B7280]">{[row.niche, row.city].filter(Boolean).join(" · ") || row.email}</div>
          </div>
        </Link>
      ),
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
            onClick={(e) => copy(e, referralLink(row.referralCode), "referral link")}
            className="p-1 rounded text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] cursor-pointer"
            title="Copy referral link"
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
      sortValue: (r) => r.stats?.clicks ?? 0,
      render: (r) => <span className="tabular-nums">{formatNumber(r.stats?.clicks ?? 0)}</span>,
    },
    {
      key: "orders",
      header: "Orders",
      align: "right",
      sortable: true,
      sortValue: (r) => r.stats?.orders ?? 0,
      render: (r) => <span className="tabular-nums">{formatNumber(r.stats?.orders ?? 0)}</span>,
    },
    {
      key: "revenue",
      header: "Revenue",
      align: "right",
      sortable: true,
      sortValue: (r) => r.stats?.revenue ?? 0,
      render: (r) => <span className="font-semibold tabular-nums">{formatINR(r.stats?.revenue ?? 0)}</span>,
    },
    {
      key: "rate",
      header: "Rate",
      align: "right",
      render: (r) => <span className="tabular-nums text-[#4B5563]">{r.commissionRate}%</span>,
    },
    {
      key: "earned",
      header: "Earned",
      align: "right",
      sortable: true,
      sortValue: earned,
      render: (r) => (
        <span className="font-medium text-[#ED1F24] tabular-nums" title="Pending + approved + paid commission">
          {formatINR(earned(r))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={label(r.status)} />,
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
          {canWrite && (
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
          )}
        </div>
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
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search name, email, referral code..."
              className="pl-9"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | InfluencerStatus);
              setPage(1);
            }}
            className="w-full sm:w-40"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </Select>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={handleExportCsv} disabled={rows.length === 0}>
            <Download className="w-4 h-4" />
            Export page
          </Button>
          {canWrite && (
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
          )}
        </div>
      </div>

      {storeQuery && (
        <p className="text-xs text-[#6B7280]">
          Clicks, orders and earnings show the selected storefront only.
        </p>
      )}

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={LIMIT}
        loading={loading}
        emptyTitle="No influencers yet"
        emptyDescription="Add a creator partner, or clear the filters."
      />
      <Pager meta={meta} onPage={setPage} />

      <AddInfluencerDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editing={editing}
        onSaved={() => void load()}
      />
    </div>
  );
}
