"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  MousePointerClick,
  Percent,
  ShoppingBag,
  UserCheck,
  Users,
} from "lucide-react";
import { AnalyticsCharts } from "@/components/admin/AnalyticsCharts";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { formatINR, formatNumber } from "@/lib/utils";
import type { DateRangePreset } from "@/types/affiliate";

const PRESET_MULTIPLIER: Record<DateRangePreset, number> = {
  today: 0.06,
  "7d": 0.25,
  "30d": 1,
  "90d": 2.4,
  custom: 1.2,
};

export default function InfluencerOverviewPage() {
  const { influencers, commissions, dateRange, setDateRange } = useAffiliateStore();
  const mult = PRESET_MULTIPLIER[dateRange.preset];

  const stats = useMemo(() => {
    const totalInfluencers = influencers.length;
    const activeInfluencers = influencers.filter((i) => i.status === "Active").length;
    const totalClicks = Math.round(
      influencers.reduce((sum, i) => sum + i.referralClicks, 0) * mult
    );
    const totalConversions = Math.round(
      influencers.reduce((sum, i) => sum + i.ordersCount, 0) * mult
    );
    const affiliateRevenue = Math.round(
      influencers.reduce((sum, i) => sum + i.revenueGenerated, 0) * mult
    );

    const pendingCommission = commissions
      .filter((c) => c.status === "Pending" || c.status === "On Hold")
      .reduce((sum, c) => sum + c.commissionAmount, 0);
    const approvedCommission = commissions
      .filter((c) => c.status === "Approved")
      .reduce((sum, c) => sum + c.commissionAmount, 0);
    const paidCommission = commissions
      .filter((c) => c.status === "Paid")
      .reduce((sum, c) => sum + c.commissionAmount, 0);
    const reversedCommission = commissions
      .filter((c) => c.status === "Reversed")
      .reduce((sum, c) => sum + c.commissionAmount, 0);

    const totalCommission = pendingCommission + approvedCommission + paidCommission;

    return {
      totalInfluencers,
      activeInfluencers,
      totalClicks,
      totalConversions,
      affiliateRevenue,
      totalCommission,
      pendingCommission,
      paidCommission,
      approvedCommission,
      reversedCommission,
    };
  }, [influencers, commissions, mult]);

  const clicksSeries = useMemo(() => {
    const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months.map((month, idx) => {
      const clicks = Math.round(
        influencers.reduce((sum, inf) => sum + (inf.monthlyPerformance[idx]?.clicks || 0), 0) * mult
      );
      const conversions = Math.round(
        influencers.reduce(
          (sum, inf) => sum + (inf.monthlyPerformance[idx]?.conversions || 0),
          0
        ) * mult
      );
      return { label: month, clicks, conversions };
    });
  }, [influencers, mult]);

  const revenueSeries = useMemo(
    () =>
      [...influencers]
        .sort((a, b) => b.revenueGenerated - a.revenueGenerated)
        .map((inf) => ({
          name: inf.name.split(" ")[0],
          revenue: Math.round(inf.revenueGenerated * mult),
        })),
    [influencers, mult]
  );

  const commissionDistribution = [
    { name: "Paid", value: stats.paidCommission || 1, color: "#10B981" },
    { name: "Approved", value: stats.approvedCommission || 1, color: "#3B82F6" },
    { name: "Pending", value: stats.pendingCommission || 1, color: "#F59E0B" },
    { name: "Reversed", value: stats.reversedCommission || 1, color: "#EF4444" },
  ];

  const topInfluencers = useMemo(
    () =>
      [...influencers]
        .sort((a, b) => b.revenueGenerated - a.revenueGenerated)
        .slice(0, 5),
    [influencers]
  );

  return (
    <div className="space-y-6">
      {/* Top Bar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#111111]">
            Affiliate Performance Overview
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Track referral traffic, attributed revenue, and commission liabilities across D-Zone.
          </p>
        </div>
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Influencers"
          value={formatNumber(stats.totalInfluencers)}
          delta={14.2}
          icon={Users}
        />
        <StatCard
          title="Active Influencers"
          value={formatNumber(stats.activeInfluencers)}
          delta={8.5}
          icon={UserCheck}
        />
        <StatCard
          title="Total Referral Clicks"
          value={formatNumber(stats.totalClicks)}
          delta={21.4}
          icon={MousePointerClick}
        />
        <StatCard
          title="Total Conversions"
          value={formatNumber(stats.totalConversions)}
          delta={16.8}
          icon={ShoppingBag}
        />
        <StatCard
          title="Affiliate Revenue"
          value={formatINR(stats.affiliateRevenue)}
          delta={19.3}
          icon={IndianRupee}
          highlight
        />
        <StatCard
          title="Total Commission"
          value={formatINR(stats.totalCommission)}
          delta={15.1}
          icon={Percent}
        />
        <StatCard
          title="Pending Commission"
          value={formatINR(stats.pendingCommission)}
          delta={-3.4}
          icon={Clock}
        />
        <StatCard
          title="Paid Commission"
          value={formatINR(stats.paidCommission)}
          delta={11.7}
          icon={CheckCircle2}
        />
      </div>

      {/* Analytics Charts */}
      <AnalyticsCharts
        clicksSeries={clicksSeries}
        revenueSeries={revenueSeries}
        commissionDistribution={commissionDistribution}
      />

      {/* 4. Top Performing Influencers Ranking Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#111111]">
              Top Performing Influencers
            </h3>
            <p className="text-xs text-[#6B7280]">
              Ranked by gross attributed revenue in selected period
            </p>
          </div>
          <Link href="/admin/influencers">
            <Button variant="outline" size="sm">
              View All Influencers
            </Button>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Influencer</th>
                <th className="px-4 py-3">Referral Code</th>
                <th className="px-4 py-3 text-right">Clicks</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Conv. Rate</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Est. Commission</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {topInfluencers.map((inf, idx) => {
                const convRate =
                  inf.referralClicks > 0
                    ? ((inf.ordersCount / inf.referralClicks) * 100).toFixed(2)
                    : "0.00";
                const estCommission = Math.round(
                  inf.revenueGenerated * mult * (inf.commissionRate / 100)
                );
                return (
                  <tr key={inf.id} className="hover:bg-[#F9FAFB] transition-colors">
                    <td className="px-4 py-3 font-semibold text-[#6B7280] tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/influencers/${inf.id}`}
                        className="flex items-center gap-2.5 font-medium text-[#111111] hover:text-[#ED1F24]"
                      >
                        <img
                          src={inf.avatar}
                          alt={inf.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB]"
                        />
                        <div>
                          <div>{inf.name}</div>
                          <div className="text-xs text-[#6B7280] font-normal">{inf.niche}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#374151]">
                      {inf.referralCode}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(Math.round(inf.referralClicks * mult))}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(Math.round(inf.ordersCount * mult))}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#6B7280]">
                      {convRate}%
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatINR(Math.round(inf.revenueGenerated * mult))}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#ED1F24] tabular-nums">
                      {formatINR(estCommission)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inf.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
