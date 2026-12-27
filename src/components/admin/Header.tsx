"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, ChevronRight, Globe, LogOut, Menu, Search } from "lucide-react";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { useAdminBrand, type BrandFilterValue } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  ADMIN_SESSION_EVENT,
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  type AdminUser,
} from "@/lib/adminAuth";
import { getAdminMe } from "@/lib/adminRbacApi";
import {
  globalAdminSearch,
  listAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNotification,
  type AdminSearchResponse,
} from "@/lib/analyticsAndContactApi";

const ROUTE_TITLES: Record<string, { title: string; crumbs: Array<{ label: string; href?: string }> }> = {
  "/admin": {
    title: "Dashboard",
    crumbs: [{ label: "Admin" }, { label: "Dashboard" }],
  },
  "/admin/categories": {
    title: "Categories",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Categories" }],
  },
  "/admin/products": {
    title: "Products",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Products" }],
  },
  "/admin/inventory": {
    title: "Inventory & Low Stock",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Inventory" }],
  },
  "/admin/orders": {
    title: "Orders & Fulfillment",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Orders" }],
  },
  "/admin/customers": {
    title: "Customers Directory",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Customers" }],
  },
  "/admin/flash-sales": {
    title: "Flash Sales & Deals",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Flash Sales & Deals" }],
  },
  "/admin/coupons": {
    title: "Coupons",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Coupons" }],
  },
  "/admin/banners": {
    title: "Banners",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Banners" }],
  },
  "/admin/newsletter": {
    title: "Newsletter",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Newsletter" }],
  },
  "/admin/returns": {
    title: "Returns",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Returns" }],
  },
  "/admin/reviews": {
    title: "Product Reviews",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Product Reviews" }],
  },
  "/admin/contacts": {
    title: "Messages",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Messages" }],
  },
  "/admin/reports": {
    title: "Reports",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Reports" }],
  },
  "/admin/settings": {
    title: "Settings & RBAC",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Settings" }],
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
    title: "Influencer Coupons",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Influencer Coupons" }],
  },
  "/admin/influencers/commissions": {
    title: "Commission Management",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Commissions" }],
  },
  "/admin/influencers/applications": {
    title: "Partner Applications",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Applications" }],
  },
  "/admin/influencers/payouts": {
    title: "Payout Management",
    crumbs: [{ label: "Admin", href: "/admin" }, { label: "Influencer Management" }, { label: "Payouts" }],
  },
};

export function Header({ onOpenMobile }: { onOpenMobile: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { selectedBrand, setSelectedBrand, storeQuery, brandOptions } = useAdminBrand();
  const { dateRange, setDateRange, globalSearch, setGlobalSearch } = useAffiliateStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [searchResults, setSearchResults] = useState<AdminSearchResponse | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    const sync = () => {
      const token = getAdminToken();
      if (!token) {
        setAdminUser(null);
        return;
      }
      setAdminUser(getAdminUser());
      getAdminMe()
        .then((me) => setAdminUser(me))
        .catch(() => {});
    };
    sync();
    window.addEventListener(ADMIN_SESSION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADMIN_SESSION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!getAdminToken()) return;
    listAdminNotifications(storeQuery)
      .then((items) => setNotifications(items))
      .catch(() => {});
  }, [pathname, storeQuery]);

  useEffect(() => {
    const q = globalSearch.trim();
    if (!q || !getAdminToken()) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      globalAdminSearch({ q, store: storeQuery, limit: 5 })
        .then((res) => {
          setSearchResults(res);
          setSearchOpen(true);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [globalSearch, storeQuery]);

  const unreadApiCount = notifications.filter((n) => !n.isRead).length;
  const pendingCount = unreadApiCount;

  const meta = ROUTE_TITLES[pathname] || (pathname.startsWith("/admin/influencers/applications/") ? {
    title: "Partner Application",
    crumbs: [
      { label: "Admin", href: "/admin" },
      { label: "Applications", href: "/admin/influencers/applications" },
      { label: "Review" },
    ],
  } : null) || {
    title: pathname.startsWith("/admin/influencers/") ? "Influencer Profile" : "Admin Workspace",
    crumbs: [
      { label: "Admin", href: "/admin" },
      { label: "Influencer Management", href: "/admin/influencers/overview" },
      { label: pathname.split("/").pop()?.replace(/-/g, " ") || "Details" },
    ],
  };

  const displayName = adminUser?.name || adminUser?.email || "Admin";
  const initials =
    displayName
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "A";
  const roleValue = adminUser?.role as unknown;
  const roleName =
    typeof roleValue === "string"
      ? roleValue
      : ((roleValue as { name?: string } | null)?.name ?? "");
  const roleLabel = roleName
    ? roleName
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "Admin";

  // On phones these sit in a second row, so the page title keeps its room.
  const brandFilter = (
    <div className="flex shrink-0 items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs text-[#111111]">
            <Globe className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
            <select
              aria-label="Global brand filter"
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value as BrandFilterValue)}
              disabled={brandOptions.length < 2}
              title={
                brandOptions.length < 2
                  ? "Your account manages this storefront only"
                  : undefined
              }
              className="bg-transparent text-xs font-medium text-[#111111] focus:outline-none cursor-pointer disabled:cursor-default"
            >
              {brandOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
  );
  const searchBox = (
    <div className="flex items-center relative w-full">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 pointer-events-none" />
            <input
              type="search"
              aria-label="Search products, orders and customers"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              onFocus={() => {
                if (searchResults) setSearchOpen(true);
              }}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              placeholder="Search products, orders, customers..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs text-[#111111] placeholder:text-[#9CA3AF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ED1F24]/20 focus:border-[#ED1F24]"
            />
            {searchOpen && searchResults && (
              <div className="absolute left-auto right-0 md:left-0 md:right-auto top-11 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#E5E7EB] rounded-xl shadow-lg p-2 z-40 max-h-80 overflow-y-auto text-xs">
                {!(searchResults.products?.length || searchResults.orders?.length || searchResults.customers?.length) ? (
                  <p className="p-2 text-[#6B7280] text-center">No matching records found.</p>
                ) : (
                  <div className="space-y-2">
                    {searchResults.products?.length ? (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-[#6B7280]">Products</div>
                        {searchResults.products.map((p) => (
                          <Link
                            key={p.id}
                            href="/admin/products"
                            onClick={() => setSearchOpen(false)}
                            className="flex justify-between px-2 py-1.5 rounded hover:bg-[#F3F4F6]"
                          >
                            <span className="font-medium text-[#111111] truncate">{p.name}</span>
                            <span className="text-[#6B7280]">₹{Number(p.price || 0).toLocaleString("en-IN")}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                    {searchResults.orders?.length ? (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-[#6B7280]">Orders</div>
                        {searchResults.orders.map((o) => (
                          <Link
                            key={o.id}
                            href={`/admin/orders?order=${o.id}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex justify-between px-2 py-1.5 rounded hover:bg-[#F3F4F6]"
                          >
                            <span className="font-medium text-[#111111]">#{o.orderNumber || o.id}</span>
                            <span className="text-[#6B7280]">{o.orderStatus || "CONFIRMED"}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                    {searchResults.customers?.length ? (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-[#6B7280]">Customers</div>
                        {searchResults.customers.map((c) => (
                          <Link
                            key={c.id}
                            href="/admin/customers"
                            onClick={() => setSearchOpen(false)}
                            className="flex justify-between px-2 py-1.5 rounded hover:bg-[#F3F4F6]"
                          >
                            <span className="font-medium text-[#111111] truncate">{c.name}</span>
                            <span className="text-[#6B7280] truncate">{c.email}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
  );
  // Only the influencer pages can be narrowed to dates here.
  const usesDates = pathname.startsWith("/admin/influencers");
  const dateFilter = <DateRangeFilter value={dateRange} onChange={setDateRange} compact />;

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
            <div className="hidden sm:flex items-center gap-1 whitespace-nowrap text-[11px] text-[#6B7280] capitalize">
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

        {/* Right: Brand Filter, Search, Date Filter, Notifications, Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden md:block">{brandFilter}</div>
          <div className="hidden md:block w-56 lg:w-64">{searchBox}</div>
          {usesDates && <div className="hidden 2xl:block">{dateFilter}</div>}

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
              <div className="absolute -right-12 sm:right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#E5E7EB] rounded-xl shadow-lg p-3 z-40">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                  <span className="text-xs font-semibold text-[#111111]">Notifications</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#ED1F24] font-medium">{pendingCount} unread</span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markAllAdminNotificationsRead()
                            .then(() =>
                              setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
                            )
                            .catch(() => {});
                        }}
                        className="text-[10px] font-semibold text-[#6B7280] hover:text-[#111111]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>
                <div className="py-2 space-y-2 text-xs max-h-72 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        onClick={() => {
                          setNotifOpen(false);
                          // Straight to the order; /admin/orders/<id> only redirects there.
                          if (n.link?.startsWith("/admin/")) router.push(n.link.replace(/^\/admin\/orders\/([^/?]+)$/, "/admin/orders?order=$1"));
                          if (!n.isRead) {
                            markAdminNotificationRead(n.id)
                              .then(() =>
                                setNotifications((prev) =>
                                  prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))
                                )
                              )
                              .catch(() => {});
                          }
                        }}
                        className={`block w-full text-left p-2 rounded-lg cursor-pointer hover:bg-[#F8F9FA] ${
                          n.isRead ? "opacity-60" : "bg-[#FFF5F5]"
                        }`}
                      >
                        <p className="font-medium text-[#111111]">{n.title}</p>
                        {n.message && <p className="text-[#6B7280] mt-0.5">{n.message}</p>}
                      </button>
                    ))
                  ) : (
                    <p className="p-2 text-[#6B7280] text-center">No new notifications.</p>
                  )}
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
                {initials}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-[#111111]">
                {displayName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1.5 z-40 text-xs">
                <div className="px-3 py-2 border-b border-[#E5E7EB]">
                  <p className="font-semibold text-[#111111] truncate">{displayName}</p>
                  <p className="text-[#6B7280]">
                    {roleLabel} • D-Zone
                  </p>
                  {adminUser?.email && (
                    <p className="text-[#6B7280] truncate">{adminUser.email}</p>
                  )}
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
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={async () => {
                    setSigningOut(true);
                    try {
                      await clearAdminSession();
                    } finally {
                      setSigningOut(false);
                      setProfileOpen(false);
                      setNotifications([]);
                      setSearchResults(null);
                      if (typeof window !== "undefined") {
                        window.location.replace("/admin");
                      }
                    }
                  }}
                  className="w-full text-left px-3 py-2 text-[#374151] hover:bg-[#F8F9FA] flex items-center gap-2 border-t border-[#E5E7EB] cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {signingOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="md:hidden flex items-center gap-2 px-4 pb-3">
        {brandFilter}
        <div className="min-w-0 flex-1">{searchBox}</div>
      </div>
      {usesDates && <div className="2xl:hidden px-4 sm:px-6 lg:px-8 pb-3">{dateFilter}</div>}
    </header>
  );
}
