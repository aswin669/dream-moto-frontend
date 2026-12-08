"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Button, Card } from "@/components/admin/ui/primitives";

const SECTION_INFO: Record<string, { title: string; subtitle: string; storeLink?: string }> = {
  products: {
    title: "Products Catalog",
    subtitle: "Manage product variants, sizes, colors, and pricing across Dream Moto & Decore Dreams.",
    storeLink: "/dream-moto-store/#/admin/products",
  },
  categories: {
    title: "Categories",
    subtitle: "Organize D-Zone product lines across Motorcycle Gear and Home Decore.",
    storeLink: "/dream-moto-store/#/admin/categories",
  },
  orders: {
    title: "Orders & Fulfillment",
    subtitle: "Review storefront orders, invoices, and delivery statuses.",
    storeLink: "/dream-moto-store/#/admin/orders",
  },
  customers: {
    title: "Customers Directory",
    subtitle: "View registered D2C buyers and order history.",
    storeLink: "/dream-moto-store/#/admin/customers",
  },
  inventory: {
    title: "Inventory & Variant Stock",
    subtitle: "Monitor low-stock alerts and per-variant (Size + Color) stock counts.",
    storeLink: "/dream-moto-store/#/admin/products",
  },
  reports: {
    title: "Reports & Analytics",
    subtitle: "Export affiliate performance, referral attribution, and payout settlement reports.",
  },
  settings: {
    title: "Admin Settings",
    subtitle: "Configure attribution cookie windows (30 days), default commission tiers, and payout cycles.",
  },
};

export default function AdminSectionPage() {
  const params = useParams<{ section: string }>();
  const key = (params?.section || "").toLowerCase();
  const info = SECTION_INFO[key] || {
    title: key.replace(/-/g, " ").toUpperCase() || "Workspace",
    subtitle: "D-Zone store administration workspace.",
  };

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#111111]">{info.title}</h2>
          <p className="text-sm text-[#6B7280] mt-1">{info.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {info.storeLink && (
            <a href={info.storeLink}>
              <Button variant="outline">
                Open Storefront Admin <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </a>
          )}
          <Link href="/admin/influencers/overview">
            <Button variant="primary">
              Influencer Overview <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
