import React from "react";
import "./admin.css";
import { AffiliateStoreProvider } from "@/context/AffiliateStoreContext";
import { DashboardLayout } from "@/components/admin/DashboardLayout";
import { AdminAuthGuard } from "@/components/admin/AdminAuthGuard";

export const metadata = {
  title: "D-ZONE Admin — Influencer & Affiliate Management",
  description:
    "D-Zone Influencer & Affiliate Management Dashboard for Dream Moto, Decore Dreams, and D-Zone.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthGuard>
      <AffiliateStoreProvider>
        <DashboardLayout>{children}</DashboardLayout>
      </AffiliateStoreProvider>
    </AdminAuthGuard>
  );
}
