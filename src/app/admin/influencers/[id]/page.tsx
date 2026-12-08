"use client";

import React, { use, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Edit,
  ExternalLink,
  IndianRupee,
  MousePointerClick,
  Percent,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AddInfluencerDialog } from "@/components/admin/AddInfluencerDialog";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, ConfirmDialog } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { cn, formatINR, formatNumber } from "@/lib/utils";

type DetailTab =
  | "overview"
  | "referrals"
  | "orders"
  | "coupons"
  | "commissions"
  | "payouts";

const TABS: Array<{ id: DetailTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "referrals", label: "Referral Activity" },
  { id: "orders", label: "Orders" },
  { id: "coupons", label: "Coupon Codes" },
  { id: "commissions", label: "Commissions" },
  { id: "payouts", label: "Payout History" },
];

export default function InfluencerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    influencers,
    referrals,
    coupons,
    commissions,
    payouts,
    setInfluencerStatus,
    notify,
  } = useAffiliateStore();

  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);

  const influencer = influencers.find((inf) => inf.id === id);

  const infReferrals = useMemo(
    () => referrals.filter((r) => r.influencerId === id),
    [referrals, id]
  );
  const infCoupons = useMemo(
    () => coupons.filter((c) => c.influencerId === id),
    [coupons, id]
  );
  const infCommissions = useMemo(
    () => commissions.filter((c) => c.influencerId === id),
    [commissions, id]
  );
  const infPayouts = useMemo(
    () => payouts.filter((p) => p.influencerId === id),
    [payouts, id]
  );

  if (!influencer) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-base font-semibold text-[#111111]">Influencer not found</p>
        <Link href="/admin/influencers">
          <Button variant="outline">Back to Influencers</Button>
        </Link>
      </Card>
    );
  }

  const referralUrl = `https://dream-moto-six.vercel.app/?ref=${influencer.referralCode}`;
  const conversionRate =
    influencer.referralClicks > 0
      ? ((influencer.ordersCount / influencer.referralClicks) * 100).toFixed(2)
      : "0.00";

  const pendingComm = infCommissions
    .filter((c) => c.status === "Pending" || c.status === "On Hold")
    .reduce((s, c) => s + c.commissionAmount, 0);
  const approvedComm = infCommissions
    .filter((c) => c.status === "Approved")
    .reduce((s, c) => s + c.commissionAmount, 0);
  const paidComm = infCommissions
    .filter((c) => c.status === "Paid")
    .reduce((s, c) => s + c.commissionAmount, 0);
  const totalComm = pendingComm + approvedComm + paidComm;

  const isSuspended = influencer.status === "Suspended";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/influencers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111111]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Influencers
        </Link>
      </div>

      {/* Profile Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={influencer.avatar}
              alt={influencer.name}
              className="w-16 h-16 rounded-full object-cover border border-[#E5E7EB] shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-bold text-[#111111]">{influencer.name}</h2>
                <StatusBadge status={influencer.status} />
              </div>
              <p className="text-xs text-[#6B7280] mt-1">
                {influencer.email} • {influencer.phone} • {influencer.city}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs">
                  <span className="text-[#6B7280]">Referral Link:</span>
                  <span className="font-mono text-[#111111] truncate max-w-[240px]">
                    {referralUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(referralUrl);
                      notify("Referral link copied to clipboard.");
                    }}
                    className="inline-flex items-center gap-1 text-[#ED1F24] font-medium hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>

                {influencer.instagramUrl && (
                  <a
                    href={influencer.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E7EB] text-xs text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    Instagram <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {influencer.youtubeUrl && (
                  <a
                    href={influencer.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E7EB] text-xs text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Edit className="w-4 h-4" />
              Edit Influencer
            </Button>
            <Button
              variant={isSuspended ? "secondary" : "danger"}
              onClick={() => setSuspendOpen(true)}
            >
              <Ban className="w-4 h-4" />
              {isSuspended ? "Reactivate Influencer" : "Suspend Influencer"}
            </Button>
          </div>
        </div>
      </Card>

      {/* 8 Performance Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Clicks"
          value={formatNumber(influencer.referralClicks)}
          icon={MousePointerClick}
          subtitle="All-time referral visits"
        />
        <StatCard
          title="Total Orders"
          value={formatNumber(influencer.ordersCount)}
          icon={ShoppingBag}
          subtitle="Attributed orders"
        />
        <StatCard
          title="Conversion Rate"
          value={`${conversionRate}%`}
          icon={TrendingUp}
          subtitle="Orders / clicks"
        />
        <StatCard
          title="Total Revenue"
          value={formatINR(influencer.revenueGenerated)}
          icon={IndianRupee}
          subtitle={`${influencer.commissionRate}% commission rate`}
          highlight
        />
        <StatCard
          title="Total Commission"
          value={formatINR(totalComm)}
          icon={Percent}
          subtitle="Tracked ledger total"
        />
        <StatCard
          title="Pending Commission"
          value={formatINR(pendingComm)}
          icon={Clock}
          subtitle="Awaiting approval"
        />
        <StatCard
          title="Approved Commission"
          value={formatINR(approvedComm)}
          icon={CheckCircle2}
          subtitle="Ready for payout"
        />
        <StatCard
          title="Paid Commission"
          value={formatINR(paidComm)}
          icon={IndianRupee}
          subtitle="Settled via UPI/NEFT"
        />
      </div>

      {/* Tabs */}
      <div className="border-b border-[#E5E7EB] flex items-center gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer",
              activeTab === t.id
                ? "border-[#ED1F24] text-[#111111]"
                : "border-transparent text-[#6B7280] hover:text-[#111111]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="p-5 lg:col-span-8">
            <h3 className="text-sm font-semibold text-[#111111]">
              Monthly Performance (Clicks, Conversions &amp; Revenue)
            </h3>
            <p className="text-xs text-[#6B7280] mb-4">
              6-month creator attribution trajectory
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={influencer.monthlyPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) =>
                      name === "Revenue (₹)" ? formatINR(Number(val)) : formatNumber(Number(val))
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line yAxisId="left" type="monotone" dataKey="clicks" name="Clicks" stroke="#111111" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="conversions" name="Conversions" stroke="#ED1F24" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 lg:col-span-4 space-y-4">
            <h3 className="text-sm font-semibold text-[#111111]">Creator Notes &amp; Terms</h3>
            <div className="text-xs space-y-2.5 text-[#4B5563]">
              <div className="flex justify-between py-2 border-b border-[#E5E7EB]">
                <span>Niche</span>
                <strong className="text-[#111111]">{influencer.niche}</strong>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E5E7EB]">
                <span>Joined Date</span>
                <strong className="text-[#111111]">{influencer.joinedDate}</strong>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E5E7EB]">
                <span>Commission Rate</span>
                <strong className="text-[#111111]">{influencer.commissionRate}%</strong>
              </div>
              <div className="pt-1">
                <p className="text-[#6B7280] mb-1">Internal Notes</p>
                <p className="text-[#111111] leading-relaxed bg-[#F8F9FA] p-3 rounded-lg border border-[#E5E7EB]">
                  {influencer.notes || "No internal notes recorded."}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === "referrals" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase text-[#6B7280]">
                  <th className="px-4 py-3">Visitor ID</th>
                  <th className="px-4 py-3">Landing Page</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Click Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {infReferrals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-xs text-[#6B7280]">
                      No referral visits recorded yet.
                    </td>
                  </tr>
                ) : (
                  infReferrals.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono text-xs">{r.visitorId}</td>
                      <td className="px-4 py-3 text-xs">{r.landingPage}</td>
                      <td className="px-4 py-3 text-xs">{r.source}</td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">{r.clickDate}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.converted ? "Converted" : "Not Converted"} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {(activeTab === "orders" || activeTab === "commissions") && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase text-[#6B7280]">
                  <th className="px-4 py-3">Commission ID</th>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Storefront / Items</th>
                  <th className="px-4 py-3 text-right">Order Amount</th>
                  <th className="px-4 py-3 text-right">Commission</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {infCommissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-xs text-[#6B7280]">
                      No orders or commissions found for this influencer.
                    </td>
                  </tr>
                ) : (
                  infCommissions.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono text-xs">{c.id}</td>
                      <td className="px-4 py-3 font-mono text-xs">{c.orderNumber}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-[#111111]">{c.storefront}</div>
                        <div className="text-[#6B7280]">{c.productSummary}</div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatINR(c.orderAmount)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#ED1F24] tabular-nums">
                        {formatINR(c.commissionAmount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">{c.createdDate}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === "coupons" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase text-[#6B7280]">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {infCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-xs text-[#6B7280]">
                      No coupon codes assigned yet.
                    </td>
                  </tr>
                ) : (
                  infCoupons.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{c.code}</td>
                      <td className="px-4 py-3 text-xs">
                        {c.discountType === "Percentage"
                          ? `${c.discountValue}%`
                          : formatINR(c.discountValue)}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {c.usageCount} / {c.maxUsage}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">{c.expiryDate}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === "payouts" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold uppercase text-[#6B7280]">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Payment Ref (UTR)</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {infPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-xs text-[#6B7280]">
                      No payouts recorded yet.
                    </td>
                  </tr>
                ) : (
                  infPayouts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{p.reference}</td>
                      <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4B5563]">
                        {p.paymentReference}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatINR(p.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">{p.payoutDate}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <AddInfluencerDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        editing={influencer}
      />

      <ConfirmDialog
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        onConfirm={() => {
          setInfluencerStatus(influencer.id, isSuspended ? "Active" : "Suspended");
          setSuspendOpen(false);
        }}
        title={isSuspended ? "Reactivate Influencer?" : "Suspend Influencer?"}
        description={
          isSuspended
            ? `Reactivating ${influencer.name} will resume referral attribution and coupon redemptions.`
            : `Suspending ${influencer.name} pauses new referral tracking and payouts until reinstated.`
        }
        confirmLabel={isSuspended ? "Reactivate" : "Suspend"}
        confirmVariant={isSuspended ? "primary" : "danger"}
      />
    </div>
  );
}
