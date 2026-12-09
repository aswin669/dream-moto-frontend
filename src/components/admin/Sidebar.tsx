"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Link2,
  Package,
  Percent,
  Settings,
  ShoppingCart,
  Ticket,
  Users,
  UserCheck,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOP_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Categories", href: "/admin/categories", icon: FolderTree },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Flash Sales & Deals", href: "/admin/flash-sales", icon: Zap },
];

const INFLUENCER_NAV: NavItem[] = [
  { label: "Overview", href: "/admin/influencers/overview", icon: BarChart3 },
  { label: "Influencers", href: "/admin/influencers", icon: UserCheck },
  { label: "Referral Tracking", href: "/admin/influencers/referrals", icon: Link2 },
  { label: "Coupon Codes", href: "/admin/influencers/coupons", icon: Ticket },
  { label: "Commissions", href: "/admin/influencers/commissions", icon: Percent },
  { label: "Payouts", href: "/admin/influencers/payouts", icon: Wallet },
];

const BOTTOM_NAV: NavItem[] = [
  { label: "Reports & Analytics", href: "/admin/reports", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const [influencerOpen, setInfluencerOpen] = useState(true);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/influencers") {
      return (
        pathname === "/admin/influencers" ||
        (pathname.startsWith("/admin/influencers/") &&
          !INFLUENCER_NAV.some((item) => item.href !== "/admin/influencers" && pathname.startsWith(item.href)))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E5E7EB]">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E7EB] shrink-0">
        <Link href="/admin/influencers/overview" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#111111] flex items-center justify-center text-white font-bold text-sm tracking-tight">
            D<span className="text-[#ED1F24]">Z</span>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[#111111] leading-none">
              D-ZONE
            </div>
            <div className="text-[11px] text-[#6B7280] mt-0.5">Affiliate Admin</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {TOP_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                active
                  ? "bg-[#111111] text-white"
                  : "text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111111]"
              )}
            >
              <Icon className={cn("w-4 h-4 shrink-0", active ? "text-[#ED1F24]" : "text-[#6B7280]")} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* Expandable Influencer Management Group */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setInfluencerOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            <span>Influencer Management</span>
            <ChevronDown
              className={cn(
                "w-3.5 h-3.5 transition-transform duration-200",
                influencerOpen ? "rotate-0" : "-rotate-90"
              )}
            />
          </button>

          {influencerOpen && (
            <div className="mt-1 space-y-0.5 pl-2">
              {INFLUENCER_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMobile}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-[#ED1F24]/10 text-[#ED1F24]"
                        : "text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111111]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        active ? "text-[#ED1F24]" : "text-[#6B7280]"
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#E5E7EB] space-y-1">
          {BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-[#111111] text-white"
                    : "text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111111]"
                )}
              >
                <Icon className={cn("w-4 h-4 shrink-0", active ? "text-[#ED1F24]" : "text-[#6B7280]")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer Storefront Switcher */}
      <div className="p-3 border-t border-[#E5E7EB] space-y-1.5 shrink-0">
        <Link
          href="/"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#4B5563] bg-[#F8F9FA] hover:bg-[#F3F4F6] hover:text-[#111111] border border-[#E5E7EB]"
        >
          <span>D-Zone Storefront</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#6B7280]" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-30">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
