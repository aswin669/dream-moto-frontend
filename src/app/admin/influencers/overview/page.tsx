"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  MousePointerClick,
  Percent,
  ShoppingBag,
  UserCheck,
  Wallet,
} from "lucide-react";
import { ErrorBanner, errorText, storeLabel } from "@/components/admin/affiliate/shared";
import { StatCard } from "@/components/admin/StatCard";
import { Button, Card, Skeleton } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { getAffiliateOverview, rangeToQuery } from "@/lib/adminAffiliateApi";
import { formatINR, formatNumber } from "@/lib/utils";
import type { AffiliateOverview, CommissionStatus } from "@/types/affiliate";

const STATUS_COLORS: Record<CommissionStatus, string> = {
  PENDING: "bg-amber-400",
  APPROVED: "bg-blue-500",
  PAID: "bg-emerald-500",
  REVERSED: "bg-red-400",
};

export default function InfluencerOverviewPage() {
  const { dateRange } = useAffiliateStore();
  const { storeQuery } = useAdminBrand();
  const [data, setData] = useState<AffiliateOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await getAffiliateOverview({ ...rangeToQuery(dateRange), store: storeQuery }));
    } catch (err) {
      setError(errorText(err, "Could not load the overview."));
    }
  }, [dateRange, storeQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const c = data.commissions;
  const earned = c.PENDING + c.APPROVED + c.PAID;
  const statusTotal = earned + c.REVERSED;

  return (
    <div className="space-y-6">
      <p className="text-xs text-[#6B7280]">
        {storeQuery ? storeLabel(storeQuery) : "All storefronts"} · selected period. Revenue is the total of
        referred orders less refunds; cancelled orders are excluded.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Referral Clicks" value={formatNumber(data.clicks)} icon={MousePointerClick} />
        <StatCard
          title="Referred Orders"
          value={formatNumber(data.orders)}
          icon={ShoppingBag}
          subtitle={`${data.conversionRate}% of clicks`}
        />
        <StatCard title="Referred Revenue" value={formatINR(data.revenue)} icon={IndianRupee} highlight />
        <StatCard
          title="Active Influencers"
          value={formatNumber(data.influencers.active)}
          icon={UserCheck}
          subtitle={`${data.influencers.inactive} inactive · ${data.influencers.suspended} suspended`}
        />
        <StatCard title="Commission Earned" value={formatINR(earned)} icon={Percent} />
        <StatCard title="Pending (locked)" value={formatINR(c.PENDING)} icon={Clock} />
        <StatCard title="Approved (payable)" value={formatINR(c.APPROVED)} icon={Wallet} />
        <StatCard title="Paid" value={formatINR(c.PAID)} icon={CheckCircle2} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#111111]">Commission by status</h3>
          {statusTotal === 0 ? (
            <p className="text-sm text-[#6B7280]">No commissions in this period.</p>
          ) : (
            <>
              <div className="flex h-3 rounded-full overflow-hidden bg-[#F3F4F6]">
                {(Object.keys(STATUS_COLORS) as CommissionStatus[]).map((s) =>
                  c[s] > 0 ? (
                    <div key={s} className={STATUS_COLORS[s]} style={{ width: `${(c[s] / statusTotal) * 100}%` }} />
                  ) : null
                )}
              </div>
              <ul className="grid grid-cols-2 gap-2 text-sm">
                {(Object.keys(STATUS_COLORS) as CommissionStatus[]).map((s) => (
                  <li key={s} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#4B5563]">
                      <span className={`w-2.5 h-2.5 rounded-full ${STATUS_COLORS[s]}`} />
                      {s.charAt(0) + s.slice(1).toLowerCase()}
                    </span>
                    <span className="tabular-nums font-medium">{formatINR(c[s])}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#111111]">By storefront</h3>
          {data.byStore.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No referred orders in this period.</p>
          ) : (
            <table className="dz-stack w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[#6B7280]">
                  <th className="text-left py-1.5">Storefront</th>
                  <th className="text-right py-1.5">Orders</th>
                  <th className="text-right py-1.5">Revenue</th>
                  <th className="text-right py-1.5">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {data.byStore.map((s) => (
                  <tr key={s.store}>
                    <td data-label="Storefront" className="py-2">{storeLabel(s.store)}</td>
                    <td data-label="Orders" className="py-2 text-right tabular-nums">{formatNumber(s.orders)}</td>
                    <td data-label="Revenue" className="py-2 text-right tabular-nums">{formatINR(s.revenue)}</td>
                    <td data-label="Commission" className="py-2 text-right tabular-nums text-[#ED1F24]">{formatINR(s.commission)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#111111]">Top influencers</h3>
            <p className="text-xs text-[#6B7280]">By referred revenue in the selected period</p>
          </div>
          <Link href="/admin/influencers">
            <Button variant="outline" size="sm">
              All influencers
            </Button>
          </Link>
        </div>
        {data.topInfluencers.length === 0 ? (
          <p className="p-5 text-sm text-[#6B7280]">No referred orders yet.</p>
        ) : (
          <table className="dz-stack w-full text-left text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Influencer</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {data.topInfluencers.map((t, i) => (
                <tr key={t.influencerId} className="hover:bg-[#F9FAFB]">
                  <td data-label="#" className="px-4 py-3 text-[#6B7280] tabular-nums">{i + 1}</td>
                  <td data-label="Influencer" className="px-4 py-3">
                    <Link href={`/admin/influencers/${t.influencerId}`} className="font-medium hover:text-[#ED1F24]">
                      {t.name}
                    </Link>
                    <div className="font-mono text-[11px] text-[#6B7280]">{t.referralCode}</div>
                  </td>
                  <td data-label="Orders" className="px-4 py-3 text-right tabular-nums">{formatNumber(t.orders)}</td>
                  <td data-label="Revenue" className="px-4 py-3 text-right tabular-nums font-semibold">{formatINR(t.revenue)}</td>
                  <td data-label="Commission" className="px-4 py-3 text-right tabular-nums text-[#ED1F24]">{formatINR(t.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
