import React from "react";
import "./admin.css";
import { AdminBrandProvider } from "@/context/AdminBrandContext";
import { AffiliateStoreProvider } from "@/context/AffiliateStoreContext";
import { DashboardLayout } from "@/components/admin/DashboardLayout";
import { AdminAuthGuard } from "@/components/admin/AdminAuthGuard";

export const metadata = {
  title: "D-ZONE Admin — Unified Multi-Brand Management",
  description:
    "Unified D-Zone Admin Dashboard for D-Zone, Dream Moto, and Decore Dreams.",
  // Private back office: never index.
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthGuard>
      <AdminBrandProvider>
        <AffiliateStoreProvider>
          <DashboardLayout>{children}</DashboardLayout>
        </AffiliateStoreProvider>
      </AdminBrandProvider>
    </AdminAuthGuard>
  );
}
