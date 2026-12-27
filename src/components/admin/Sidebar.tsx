"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageSquare,
  Package,
  Percent,
  Settings,
  RotateCcw,
  ShoppingCart,
  Star,
  Ticket,
  Users,
  UserCheck,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { adminApplicationsApi } from "@/lib/adminApplicationsApi";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Permission needed to see the item; omitted = every admin. */
  permission?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const DASHBOARD: NavItem = { label: "Dashboard", href: "/admin", icon: LayoutDashboard };

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package, permission: "catalog.read" },
      { label: "Categories", href: "/admin/categories", icon: FolderTree, permission: "catalog.read" },
      { label: "Inventory", href: "/admin/inventory", icon: Boxes, permission: "inventory.read" },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Orders", href: "/admin/orders", icon: ShoppingCart, permission: "orders.read" },
      { label: "Returns", href: "/admin/returns", icon: RotateCcw, permission: "orders.read" },
      { label: "Customers", href: "/admin/customers", icon: Users, permission: "customers.read" },
      { label: "Reviews", href: "/admin/reviews", icon: Star, permission: "reviews.moderate" },
      { label: "Messages", href: "/admin/contacts", icon: MessageSquare },
    ],
  },
  {
    title: "Marketing",
    items: [
      { label: "Flash Sales & Deals", href: "/admin/flash-sales", icon: Zap, permission: "marketing.read" },
      { label: "Coupons", href: "/admin/coupons", icon: Ticket, permission: "marketing.read" },
      { label: "Banners", href: "/admin/banners", icon: ImageIcon, permission: "marketing.read" },
      { label: "Newsletter", href: "/admin/newsletter", icon: Mail, permission: "customers.read" },
    ],
  },
  {
    title: "Influencers",
    items: [
      { label: "Overview", href: "/admin/influencers/overview", icon: BarChart3, permission: "influencers.read" },
      { label: "Influencers", href: "/admin/influencers", icon: UserCheck, permission: "influencers.read" },
      { label: "Applications", href: "/admin/influencers/applications", icon: ClipboardList, permission: "influencers.applications.review" },
      { label: "Referral Tracking", href: "/admin/influencers/referrals", icon: Link2, permission: "influencers.read" },
      { label: "Influencer Coupons", href: "/admin/influencers/coupons", icon: Ticket, permission: "influencers.read" },
      { label: "Commissions", href: "/admin/influencers/commissions", icon: Percent, permission: "influencers.read" },
      { label: "Payouts", href: "/admin/influencers/payouts", icon: Wallet, permission: "influencers.read" },
    ],
  },
  {
    title: "Reports & Analytics",
    items: [{ label: "Reports", href: "/admin/reports", icon: BarChart3, permission: "orders.read" }],
  },
  {
    title: "Configuration",
    items: [{ label: "Settings", href: "/admin/settings", icon: Settings }],
  },
];

const INFLUENCER_SUBPAGES = (
  NAV_GROUPS.find((g) => g.title === "Influencers")?.items ?? []
).filter((item) => item.href !== "/admin/influencers");

const STOREFRONT_LINKS = [
  { label: "D-Zone Storefront", href: "/" },
  { label: "Dream Moto Storefront", href: "/dream-moto-store" },
  { label: "Decore Dreams Storefront", href: "/dream-decore" },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const { can } = useAdminBrand();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const canReview = can("influencers.applications.review");
  const [pendingApplications, setPendingApplications] = useState(0);

  // Pending partner applications; refreshed on navigation and every 2 minutes.
  useEffect(() => {
    if (!canReview) return;
    let alive = true;
    const refresh = () =>
      adminApplicationsApi
        .pendingCount()
        .then((n) => alive && setPendingApplications(n))
        .catch(() => {});
    void refresh();
    const t = setInterval(refresh, 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [canReview, pathname]);

  const badgeFor = (href: string) =>
    href === "/admin/influencers/applications" ? pendingApplications : 0;

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/influencers") {
      return (
        pathname === "/admin/influencers" ||
        (pathname.startsWith("/admin/influencers/") &&
          !INFLUENCER_SUBPAGES.some((item) => pathname.startsWith(item.href)))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const toggleGroup = (title: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  const renderItem = (item: NavItem, nested: boolean) => {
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
            ? nested
              ? "bg-[#ED1F24]/10 text-[#ED1F24]"
              : "bg-[#111111] text-white"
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
        {badgeFor(item.href) > 0 && (
          <span
            className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-[#ED1F24] text-white text-[11px] font-semibold inline-flex items-center justify-center tabular-nums"
            title={`${badgeFor(item.href)} pending`}
          >
            {badgeFor(item.href) > 99 ? "99+" : badgeFor(item.href)}
          </span>
        )}
      </Link>
    );
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E5E7EB]">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E7EB] shrink-0">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#111111] flex items-center justify-center text-white font-bold text-sm tracking-tight">
            D<span className="text-[#ED1F24]">Z</span>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[#111111] leading-none">
              D-ZONE
            </div>
            <div className="text-[11px] text-[#6B7280] mt-0.5">Unified Admin</div>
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
        {renderItem(DASHBOARD, false)}

        {NAV_GROUPS.map((group) => {
          const items = group.items.filter(
            (item) => !item.permission || can(item.permission)
          );
          if (items.length === 0) return null;
          const open = !collapsed.has(group.title);
          return (
            <div key={group.title} className="pt-2">
              <button
                type="button"
                onClick={() => toggleGroup(group.title)}
                aria-expanded={open}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              >
                <span>{group.title}</span>
                <ChevronDown
                  className={cn(
                    "w-3.5 h-3.5 transition-transform duration-200",
                    open ? "rotate-0" : "-rotate-90"
                  )}
                />
              </button>
              {open && (
                <div className="mt-1 space-y-0.5 pl-2">
                  {items.map((item) => renderItem(item, true))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer: links to the storefronts (they have no admin of their own) */}
      <div className="p-3 border-t border-[#E5E7EB] space-y-1.5 shrink-0">
        {STOREFRONT_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#4B5563] bg-[#F8F9FA] hover:bg-[#F3F4F6] hover:text-[#111111] border border-[#E5E7EB]"
          >
            <span>{link.label}</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#6B7280]" />
          </Link>
        ))}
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
