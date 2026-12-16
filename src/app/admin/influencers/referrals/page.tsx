"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ErrorBanner, Pager, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { listReferralClicks, rangeToQuery, type PageMeta } from "@/lib/adminAffiliateApi";
import type { ReferralClick } from "@/types/affiliate";

const LIMIT = 50;
const EMPTY_META: PageMeta = { page: 1, limit: LIMIT, total: 0, totalPages: 1 };

export default function ReferralTrackingPage() {
  const { dateRange } = useAffiliateStore();
  const { storeQuery } = useAdminBrand();
  const [rows, setRows] = useState<ReferralClick[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [converted, setConverted] = useState<"" | "true" | "false">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setPage(1), [dateRange, storeQuery, converted]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listReferralClicks({
        ...rangeToQuery(dateRange),
        store: storeQuery,
        converted: converted === "" ? undefined : converted === "true",
        page,
        limit: LIMIT,
      });
      setRows(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(errorText(err, "Could not load referral visits."));
    } finally {
      setLoading(false);
    }
  }, [dateRange, storeQuery, converted, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: ColumnDef<ReferralClick>[] = [
    { key: "when", header: "Visited", render: (r) => <span className="text-xs">{fmtDate(r.createdAt, true)}</span> },
    {
      key: "influencer",
      header: "Influencer",
      render: (r) => (
        <Link href={`/admin/influencers/${r.influencerId}`} className="hover:text-[#ED1F24]">
          <div className="text-sm font-medium">{r.influencerName}</div>
          <div className="font-mono text-[11px] text-[#6B7280]">{r.referralCode}</div>
        </Link>
      ),
    },
    { key: "store", header: "Storefront", render: (r) => <span className="text-xs">{storeLabel(r.store)}</span> },
    {
      key: "landing",
      header: "Landing page",
      render: (r) => <span className="text-xs text-[#4B5563] break-all">{r.landingPath || "/"}</span>,
    },
    {
      key: "referrer",
      header: "Came from",
      render: (r) => <span className="text-xs text-[#6B7280] break-all">{r.referrer || "Direct"}</span>,
    },
    {
      key: "visitor",
      header: "Visitor",
      render: (r) => <span className="font-mono text-[11px] text-[#6B7280]">{r.visitorId.slice(0, 10)}…</span>,
    },
    {
      key: "converted",
      header: "Orders",
      render: (r) =>
        r.orderNumbers.length ? (
          <div className="space-y-0.5">
            <StatusBadge status="Converted" />
            <div className="text-[11px] font-mono text-[#4B5563]">{r.orderNumbers.join(", ")}</div>
          </div>
        ) : (
          <StatusBadge status="Not Converted" />
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#6B7280] max-w-2xl">
          One row per referral visit (repeat visits by the same browser within 30 minutes count once). IP
          addresses are stored only as salted hashes.
        </p>
        <Select
          value={converted}
          onChange={(e) => setConverted(e.target.value as "" | "true" | "false")}
          className="w-full sm:w-44"
        >
          <option value="">All visits</option>
          <option value="true">Converted</option>
          <option value="false">Not converted</option>
        </Select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        pageSize={LIMIT}
        loading={loading}
        emptyTitle="No referral visits in this period"
        emptyDescription="Visits appear when shoppers open a ?ref= link."
      />
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}
