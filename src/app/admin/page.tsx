"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  IndianRupee,
  MessageSquare,
  Package,
  Percent,
  RotateCcw,
  ShoppingCart,
  Star,
  Ticket,
  Truck,
  UserCheck,
} from "lucide-react";
import { fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { getAffiliateOverview } from "@/lib/adminAffiliateApi";
import { listAdminOrders, listAdminReturns } from "@/lib/adminOrdersApi";
import { listLowStockInventory } from "@/lib/productsApi";
import { getAdminDashboardAnalytics, listAdminContacts, type DashboardAnalytics } from "@/lib/analyticsAndContactApi";
import { listAdminReviews } from "@/lib/reviewsApi";
import type { AffiliateOverview } from "@/types/affiliate";
import type { Order } from "@/types/order";
import { formatINR, formatNumber } from "@/lib/utils";

/** Today's date in India, as the sales figures name it. */
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

interface Waiting {
  returns: number;
  reviews: number;
  messages: number;
}

export default function AdminRootPage() {
  const { storeQuery, can } = useAdminBrand();
  const canOrders = can("orders.read");
  const canReviews = can("reviews.moderate");
  const canAffiliate = can("influencers.read");
  const [sales, setSales] = useState<DashboardAnalytics | null>(null);
  const [failed, setFailed] = useState(false);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [affiliate, setAffiliate] = useState<AffiliateOverview | null>(null);
  const [lowStock, setLowStock] = useState<number | undefined>();
  const canStock = can("inventory.read");

  useEffect(() => {
    // Only the shown store's answers may fill the page.
    let active = true;
    setSales(null);
    setFailed(false);
    setOrders(null);
    setWaiting(null);
    setAffiliate(null);
    if (canOrders) {
      getAdminDashboardAnalytics({ store: storeQuery, range: "daily", days: 30 })
        .then((d) => active && setSales(d))
        .catch(() => active && setFailed(true));
      listAdminOrders({ store: storeQuery, limit: 6 })
        .then((r) => active && setOrders(r.data))
        .catch(() => active && setOrders([]));
    }
    Promise.all([
      canOrders ? listAdminReturns({ store: storeQuery, status: "REQUESTED" }).catch(() => []) : [],
      canReviews ? listAdminReviews({ store: storeQuery, status: "PENDING" }).catch(() => []) : [],
      listAdminContacts({ status: "NEW" }).catch(() => []),
    ]).then(([returns, reviews, messages]) => {
      if (!active) return;
      setWaiting({
        returns: returns.length,
        reviews: reviews.length,
        messages: messages.filter((m) => !storeQuery || !m.store || m.store === storeQuery).length,
      });
    });
    // The sales figures bring this count along; without them it is asked for on its own.
    if (canStock && !canOrders) {
      listLowStockInventory({ store: storeQuery })
        .then((r) => active && setLowStock(r.meta.count))
        .catch(() => {});
    }
    if (canAffiliate) {
      getAffiliateOverview({ store: storeQuery })
        .then((o) => active && setAffiliate(o))
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [storeQuery, canOrders, canReviews, canAffiliate, canStock]);

  const kpis = sales?.kpis ?? {};
  const day = sales?.dailySales?.find((d) => d.date === today());
  const shown = (value: string) => (sales ? value : "—");

  const todo = [
    { label: "Orders to ship", n: kpis.pendingOrders, href: "/admin/orders", icon: Truck, show: canOrders },
    { label: "Return requests", n: waiting?.returns, href: "/admin/returns", icon: RotateCcw, show: canOrders },
    { label: "Reviews to approve", n: waiting?.reviews, href: "/admin/reviews", icon: Star, show: canReviews },
    { label: "New messages", n: waiting?.messages, href: "/admin/contacts", icon: MessageSquare, show: true },
    { label: "Products low or out of stock", n: kpis.lowStockCount ?? lowStock, href: "/admin/inventory", icon: AlertTriangle, show: canStock },
  ].filter((t) => t.show);

  const shortcuts = [
    { label: "Products", href: "/admin/products", icon: Package, show: can("catalog.read") },
    { label: "Inventory", href: "/admin/inventory", icon: Boxes, show: can("inventory.read") },
    { label: "Coupons", href: "/admin/coupons", icon: Ticket, show: can("marketing.read") },
    { label: "Influencers", href: "/admin/influencers/overview", icon: UserCheck, show: canAffiliate },
  ].filter((s) => s.show);

  return (
    <div className="space-y-6">
      {failed && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          The sales figures could not be loaded. Reload the page to try again.
        </p>
      )}

      {canOrders && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard title="Sales today" value={shown(formatINR(day?.revenue ?? 0))} icon={IndianRupee} subtitle="Without cancelled orders" highlight />
        <StatCard title="Orders today" value={shown(formatNumber(day?.orders ?? 0))} icon={ShoppingCart} subtitle="Without cancelled orders" />
        <StatCard
          title="Sales, last 30 days"
          value={shown(formatINR(kpis.totalRevenue ?? 0))}
          delta={sales ? kpis.revenueGrowthPercent : undefined}
          icon={IndianRupee}
          subtitle="vs 30 days before"
        />
        <StatCard
          title="Orders, last 30 days"
          value={shown(formatNumber(kpis.totalOrders ?? 0))}
          icon={ShoppingCart}
          subtitle={`Average ${formatINR(kpis.averageOrderValue ?? 0)}`}
        />
      </div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[#111111]">Waiting for you</h2>
          <ul className="mt-2 divide-y divide-[#F3F4F6]">
            {todo.map(({ label, n, href, icon: Icon }) => (
              <li key={label}>
                <Link href={href} className="flex items-center gap-3 py-2.5 text-sm text-[#374151] hover:text-[#ED1F24]">
                  <Icon className="w-4 h-4 text-[#6B7280]" />
                  <span>{label}</span>
                  <span className={`ml-auto font-semibold tabular-nums ${n ? "text-[#ED1F24]" : "text-[#9CA3AF]"}`}>{n ?? "—"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {canOrders && (
          <Card className="p-4 sm:p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#111111]">Latest orders</h2>
              <Link href="/admin/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-[#ED1F24]">
                All orders <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {!orders ? (
              <p className="py-6 text-sm text-[#6B7280]">Loading…</p>
            ) : orders.length === 0 ? (
              <p className="py-6 text-sm text-[#6B7280]">No orders yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#F3F4F6]">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders?order=${o.id}`} className="flex items-center gap-3 py-2.5 hover:bg-[#F9FAFB]">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#111111]">{o.orderNumber}</span>
                        <span className="block truncate text-xs text-[#6B7280]">
                          {o.customerName} • {storeLabel(o.store)}
                          {o.createdAt ? ` • ${fmtDate(o.createdAt)}` : ""}
                        </span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{formatINR(o.total)}</span>
                      <StatusBadge
                        status={o.orderStatus === "PENDING" && o.paymentMethod === "ONLINE" ? "Awaiting payment" : o.orderStatus}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      {canAffiliate && affiliate && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">Influencers</h2>
            <Link href="/admin/influencers/overview" className="inline-flex items-center gap-1 text-xs font-semibold text-[#ED1F24]">
              Overview <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            {[
              ["Sales through influencers", formatINR(affiliate.revenue)],
              ["Orders", formatNumber(affiliate.orders)],
              ["Commission to pay", formatINR(affiliate.commissions.PENDING + affiliate.commissions.APPROVED)],
              ["Commission paid", formatINR(affiliate.commissions.PAID)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="flex items-center gap-1 text-xs text-[#6B7280]">
                  <Percent className="w-3 h-3" />
                  {k}
                </dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {shortcuts.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm font-medium text-[#111111] hover:border-[#111111]"
          >
            <Icon className="w-4 h-4 text-[#ED1F24]" />
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
