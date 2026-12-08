"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Input, Select } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import type { ReferralVisit } from "@/types/affiliate";

export default function ReferralTrackingPage() {
  const { referrals, influencers, dateRange, setDateRange, globalSearch } = useAffiliateStore();

  const [influencerFilter, setInfluencerFilter] = useState("All");
  const [conversionFilter, setConversionFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [search, setSearch] = useState("");

  const infMap = useMemo(
    () => Object.fromEntries(influencers.map((i) => [i.id, i])),
    [influencers]
  );

  const q = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return referrals.filter((r) => {
      if (influencerFilter !== "All" && r.influencerId !== influencerFilter) return false;
      if (conversionFilter === "Converted" && !r.converted) return false;
      if (conversionFilter === "Not Converted" && r.converted) return false;
      if (sourceFilter !== "All" && r.source !== sourceFilter) return false;
      if (!q) return true;
      const infName = infMap[r.influencerId]?.name.toLowerCase() || "";
      return (
        r.visitorId.toLowerCase().includes(q) ||
        r.referralCode.toLowerCase().includes(q) ||
        r.landingPage.toLowerCase().includes(q) ||
        infName.includes(q)
      );
    });
  }, [referrals, influencerFilter, conversionFilter, sourceFilter, q, infMap]);

  const columns: ColumnDef<ReferralVisit>[] = [
    {
      key: "visitorId",
      header: "Visitor ID",
      render: (row) => (
        <span className="font-mono text-xs font-medium text-[#111111] bg-[#F3F4F6] px-2 py-0.5 rounded border border-[#E5E7EB]">
          {row.visitorId}
        </span>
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
      key: "referralCode",
      header: "Referral Code",
      render: (row) => <span className="font-mono text-xs text-[#374151]">{row.referralCode}</span>,
    },
    {
      key: "landingPage",
      header: "Landing Page",
      render: (row) => <span className="font-mono text-xs text-[#4B5563]">{row.landingPage}</span>,
    },
    {
      key: "source",
      header: "Referral Source",
      render: (row) => <span className="text-xs font-medium text-[#111111]">{row.source}</span>,
    },
    {
      key: "clickDate",
      header: "Click Date",
      sortable: true,
      sortValue: (row) => row.clickDate,
      render: (row) => <span className="text-xs text-[#6B7280] tabular-nums">{row.clickDate}</span>,
    },
    {
      key: "attributionExpiry",
      header: "Attribution Expiry",
      render: (row) => (
        <span className="text-xs text-[#6B7280] tabular-nums">{row.attributionExpiry}</span>
      ),
    },
    {
      key: "status",
      header: "Conversion Status",
      render: (row) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={row.converted ? "Converted" : "Not Converted"} />
          {row.orderNumber && (
            <span className="text-[11px] font-mono text-[#6B7280]">#{row.orderNumber}</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs text-[#6B7280] bg-white border border-[#E5E7EB] rounded-lg px-3 py-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Anonymized visitor hashes enforced (30-day cookie attribution window).</span>
        </div>
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Visitor ID, code, page..."
        />
        <Select
          value={influencerFilter}
          onChange={(e) => setInfluencerFilter(e.target.value)}
        >
          <option value="All">All Influencers</option>
          {influencers.map((inf) => (
            <option key={inf.id} value={inf.id}>
              {inf.name}
            </option>
          ))}
        </Select>
        <Select
          value={conversionFilter}
          onChange={(e) => setConversionFilter(e.target.value)}
        >
          <option value="All">All Conversions</option>
          <option value="Converted">Converted</option>
          <option value="Not Converted">Not Converted</option>
        </Select>
        <Select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="All">All Sources</option>
          <option value="Instagram">Instagram</option>
          <option value="YouTube">YouTube</option>
          <option value="WhatsApp">WhatsApp</option>
          <option value="Direct">Direct</option>
          <option value="Blog">Blog</option>
        </Select>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={8}
        emptyTitle="No referral visits found"
        emptyDescription="Adjust your attribution or source filters to view visitor logs."
      />
    </div>
  );
}
