"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, ChevronRight, Menu, Search } from "lucide-react";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";

const ROUTE_TITLES: Record<string, { title: string; crumbs: Array<{ label: string; href?: string }> }> = {
  "/admin": {
    title: "Dashboard",
    crumbs: [{ label: "Admin" }, { label: "Dashboard" }],
  },
  "/admin/influencers/overview": {
    title: "Influencer Overview",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Overview" }],
  },
  "/admin/influencers": {
    title: "Influencers",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Influencers" }],
  },
  "/admin/influencers/referrals": {
    title: "Referral Tracking",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Referral Tracking" }],
  },
  "/admin/influencers/coupons": {
    title: "Coupon Codes",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Coupon Codes" }],
  },
  "/admin/influencers/commissions": {
    title: "Commission Management",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Commissions" }],
  },
  "/admin/influencers/payouts": {
    title: "Payout Management",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Payouts" }],
  },
};

export function Header({ onOpenMobile }: { onOpenMobile: () => void }) {
  const pathname = usePathname();
  const { dateRange, setDateRange, globalSearch, setGlobalSearch, commissions } = useAffiliateStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const pendingCount = commissions.filter((c) => c.status === "Pending").length;

  const meta = ROUTE_TITLES[pathname] || {
    title: pathname.startsWith("/admin/influencers/") ? "Influencer Profile" : "Admin Workspace",
    crumbs: [
      { label: "Admin", href: "/admin" },
      { label: "Influencer Management", href: "/admin/influencers/overview" },
      { label: pathname.split("/").pop()?.replace(/-/g, " ") || "Details" },
    ],
  };

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E5E7EB]">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile Trigger + Title & Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-[#4B5563] hover:bg-[#F3F4F6]"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-[#6B7280] capitalize">
              {meta.crumbs.map((c, idx) => (
                <React.Fragment key={c.label}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-[#9CA3AF]" />}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-[#111111]">
                      {c.label}
                    </Link>
                  ) : (
                    <span className={idx === meta.crumbs.length - 1 ? "text-[#111111] font-medium" : ""}>
                      {c.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-[#111111] truncate">
              {meta.title}
            </h1>
          </div>
        </div>

        {/* Right: Search, Date Filter, Notifications, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden md:flex items-center relative w-56 lg:w-64">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search creator, code, order..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs text-[#111111] placeholder:text-[#9CA3AF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ED1F24]/20 focus:border-[#ED1F24]"
            />
          </div>

          <div className="hidden xl:block">
            <DateRangeFilter value={dateRange} onChange={setDateRange} compact />
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              className="relative w-9 h-9 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ED1F24] text-white text-[10px] font-semibold flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-lg p-3 z-40">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                  <span className="text-xs font-semibold text-[#111111]">Notifications</span>
                  <span className="text-[11px] text-[#ED1F24] font-medium">{pendingCount} pending</span>
                </div>
                <div className="py-2 space-y-2 text-xs">
                  <Link
                    href="/admin/influencers/commissions"
                    onClick={() => setNotifOpen(false)}
                    className="block p-2 rounded-lg hover:bg-[#F8F9FA]"
                  >
                    <p className="font-medium text-[#111111]">{pendingCount} commissions awaiting approval</p>
                    <p className="text-[#6B7280] mt-0.5">Review recent affiliate orders before payout cycle.</p>
                  </Link>
                  <Link
                    href="/admin/influencers/payouts"
                    onClick={() => setNotifOpen(false)}
                    className="block p-2 rounded-lg hover:bg-[#F8F9FA]"
                  >
                    <p className="font-medium text-[#111111]">1 payout queued for UTR confirmation</p>
                    <p className="text-[#6B7280] mt-0.5">PAY-2026-1201 for Rohan Malhotra.</p>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] cursor-pointer"
            >
              <span className="w-6 h-6 rounded-md bg-[#111111] text-white text-xs font-semibold flex items-center justify-center">
                AS
              </span>
              <span className="hidden sm:inline text-xs font-medium text-[#111111]">
                Aswin S.
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1.5 z-40 text-xs">
                <div className="px-3 py-2 border-b border-[#E5E7EB]">
                  <p className="font-semibold text-[#111111]">Aswin Sreedharan</p>
                  <p className="text-[#6B7280]">Super Admin • D-Zone</p>
                </div>
                <Link
                  href="/admin/settings"
                  onClick={() => setProfileOpen(false)}
                  className="block px-3 py-2 text-[#374151] hover:bg-[#F8F9FA]"
                >
                  Admin Settings
                </Link>
                <Link
                  href="/"
                  onClick={() => setProfileOpen(false)}
                  className="block px-3 py-2 text-[#374151] hover:bg-[#F8F9FA]"
                >
                  View Storefront
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
