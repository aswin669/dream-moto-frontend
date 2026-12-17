"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Search, Settings2 } from "lucide-react";
import { ProgramSettingsDialog } from "@/components/admin/affiliate/ApplicationDialogs";
import { Avatar, ErrorBanner, Pager, errorText, fmtDate } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import type { PageMeta } from "@/lib/adminAffiliateApi";
import { adminApplicationsApi } from "@/lib/adminApplicationsApi";
import { cn, formatNumber } from "@/lib/utils";
import {
  label,
  type ApplicationListItem,
  type ApplicationStatus,
  type SocialPlatform,
} from "@/types/affiliate";

const LIMIT = 20;
const EMPTY_META: PageMeta = { page: 1, limit: LIMIT, total: 0, totalPages: 1 };

const TABS: Array<{ value: "" | ApplicationStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "INFO_REQUESTED", label: "Info requested" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

const PLATFORMS: SocialPlatform[] = ["INSTAGRAM", "YOUTUBE", "FACEBOOK", "TIKTOK", "X", "WEBSITE", "OTHER"];

export default function ApplicationsListPage() {
  const { globalSearch } = useAffiliateStore();
  const { can } = useAdminBrand();

  const [rows, setRows] = useState<ApplicationListItem[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [counts, setCounts] = useState<Record<ApplicationStatus, number> | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | ApplicationStatus>("PENDING");
  const [platform, setPlatform] = useState<"" | SocialPlatform>("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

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
      const res = await adminApplicationsApi.list({
        status: status || undefined,
        platform: platform || undefined,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: LIMIT,
      });
      setRows(res.data);
      setMeta(res.meta);
      setCounts(res.counts);
    } catch (err) {
      setError(errorText(err, "Could not load applications."));
    } finally {
      setLoading(false);
    }
  }, [status, platform, search, from, to, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
  const countFor = (v: "" | ApplicationStatus) => (v === "" ? total : counts?.[v] ?? null);

  const columns: ColumnDef<ApplicationListItem>[] = [
    {
      key: "applicant",
      header: "Applicant",
      render: (row) => (
        <Link href={`/admin/influencers/applications/${row.id}`} className="flex items-center gap-3 group">
          <Avatar name={row.fullName} src={row.profilePhotoUrl} />
          <div>
            <div className="font-medium text-[#111111] group-hover:text-[#ED1F24] transition-colors">{row.fullName}</div>
            <div className="text-xs text-[#6B7280]">{row.email}</div>
          </div>
        </Link>
      ),
    },
    {
      key: "number",
      header: "Application",
      render: (row) => <span className="font-mono text-xs text-[#374151]">{row.applicationNumber}</span>,
    },
    {
      key: "reach",
      header: "Reach",
      align: "right",
      sortable: true,
      sortValue: (r) => r.totalFollowers,
      render: (r) => (
        <div className="text-right">
          <div className="tabular-nums font-medium">{formatNumber(r.totalFollowers)}</div>
          <div className="text-[11px] text-[#6B7280]">{r.primaryPlatform ? label(r.primaryPlatform) : "—"}</div>
        </div>
      ),
    },
    {
      key: "categories",
      header: "Content",
      render: (r) => (
        <span className="text-xs text-[#4B5563]">
          {r.contentCategories.slice(0, 3).join(", ")}
          {r.contentCategories.length > 3 ? ` +${r.contentCategories.length - 3}` : ""}
        </span>
      ),
    },
    {
      key: "location",
      header: "Location",
      render: (r) => <span className="text-xs text-[#4B5563]">{r.city}, {r.country}</span>,
    },
    {
      key: "createdAt",
      header: "Submitted",
      sortable: true,
      sortValue: (r) => r.createdAt,
      render: (r) => <span className="text-xs text-[#4B5563] whitespace-nowrap">{fmtDate(r.createdAt)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={label(r.status)} />,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Link href={`/admin/influencers/applications/${row.id}`}>
          <Button size="sm" variant="outline">
            <Eye className="w-3.5 h-3.5" />
            Review
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E5E7EB]">
        {TABS.map((t) => {
          const n = countFor(t.value);
          const active = status === t.value;
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setStatus(t.value);
                setPage(1);
              }}
              className={cn(
                "px-3 py-2 -mb-px text-sm font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2",
                active ? "border-[#ED1F24] text-[#111111]" : "border-transparent text-[#6B7280] hover:text-[#111111]"
              )}
            >
              {t.label}
              {n !== null && (
                <span
                  className={cn(
                    "text-[11px] tabular-nums px-1.5 rounded-full",
                    active ? "bg-[#ED1F24] text-white" : "bg-[#F3F4F6] text-[#4B5563]"
                  )}
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search name, email, phone, number..."
              className="pl-9"
            />
          </div>
          <Select
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value as "" | SocialPlatform);
              setPage(1);
            }}
            className="w-full sm:w-40"
          >
            <option value="">All platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{label(p)}</option>
            ))}
          </Select>
          <Input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-full sm:w-40" aria-label="Submitted from" />
          <Input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-full sm:w-40" aria-label="Submitted to" />
        </div>
        {can("influencers.read") && (
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <Settings2 className="w-4 h-4" />
            Programme settings
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={LIMIT}
        loading={loading}
        emptyTitle={status === "PENDING" ? "No applications waiting" : "No applications"}
        emptyDescription="New applications from the partner page appear here."
      />
      <Pager meta={meta} onPage={setPage} />

      <ProgramSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        canEdit={can("influencers.write")}
      />
    </div>
  );
}
