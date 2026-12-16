"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Link2,
  Percent,
  Ticket,
  UserCheck,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/admin/StatCard";
import { Button, Card } from "@/components/admin/ui/primitives";
import { useEffect, useState } from "react";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { getAffiliateOverview } from "@/lib/adminAffiliateApi";
import type { AffiliateOverview } from "@/types/affiliate";
import { formatINR, formatNumber } from "@/lib/utils";

export default function AdminRootPage() {
  const { storeQuery, can } = useAdminBrand();
  const canSeeAffiliate = can("influencers.read");
  const [overview, setOverview] = useState<AffiliateOverview | null>(null);

  useEffect(() => {
    if (!canSeeAffiliate) return;
    getAffiliateOverview({ store: storeQuery })
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [storeQuery, canSeeAffiliate]);

  const totalRevenue = overview?.revenue ?? 0;
  const totalOrders = overview?.orders ?? 0;
  const pendingCommissions = (overview?.commissions.PENDING ?? 0) + (overview?.commissions.APPROVED ?? 0);
  const completedPayouts = overview?.commissions.PAID ?? 0;

  const modules = [
    {
      title: "Influencer Overview",
      desc: "KPIs, clicks vs conversions, revenue bar charts & top creator rankings.",
      href: "/admin/influencers/overview",
      icon: BarChart3,
    },
    {
      title: "Influencers Directory",
      desc: "Manage creator profiles, referral codes, commission rates, and CSV exports.",
      href: "/admin/influencers",
      icon: UserCheck,
    },
    {
      title: "Referral Tracking",
      desc: "Anonymized visitor attribution, landing pages, and 30-day conversion windows.",
      href: "/admin/influencers/referrals",
      icon: Link2,
    },
    {
      title: "Coupon Codes",
      desc: "Create influencer-linked promo codes with percentage or ₹ fixed discounts.",
      href: "/admin/influencers/coupons",
      icon: Ticket,
    },
    {
      title: "Commissions",
      desc: "Approve, hold, or reverse order commissions with audit-ready reversal reasons.",
      href: "/admin/influencers/commissions",
      icon: Percent,
    },
    {
      title: "Payout Management",
      desc: "Batch approved commissions and record manual UPI / NEFT UTR references.",
      href: "/admin/influencers/payouts",
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111111]">D-Zone Admin Hub</h2>
          <p className="text-sm text-[#6B7280] mt-0.5">
            Unified affiliate performance, commission approvals, and storefront operations.
          </p>
        </div>
        <Link href="/admin/influencers/overview">
          <Button variant="primary">
            Open Influencer Overview
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Affiliate Revenue"
          value={formatINR(totalRevenue)}
          icon={BarChart3}
          highlight
        />
        <StatCard
          title="Attributed Orders"
          value={formatNumber(totalOrders)}
          icon={UserCheck}
        />
        <StatCard
          title="Unpaid Commissions"
          value={formatINR(pendingCommissions)}
          icon={Percent}
        />
        <StatCard
          title="Commission Paid"
          value={formatINR(completedPayouts)}
          icon={Wallet}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.href} href={m.href}>
              <Card className="p-5 h-full hover:border-[#111111] transition-colors flex flex-col justify-between gap-4">
                <div>
                  <div className="w-9 h-9 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center text-[#111111] mb-3">
                    <Icon className="w-4 h-4 text-[#ED1F24]" />
                  </div>
                  <h3 className="text-sm font-semibold text-[#111111]">{m.title}</h3>
                  <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">{m.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                  Open module <ArrowRight className="w-3.5 h-3.5 text-[#ED1F24]" />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
