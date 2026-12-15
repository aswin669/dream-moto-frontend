"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, Card } from "@/components/admin/ui/primitives";

/**
 * Catch-all for admin URLs without a page. Every module lives in this one
 * admin; the storefronts no longer have admin panels of their own.
 */
export default function AdminSectionPage() {
  const params = useParams<{ section: string }>();
  const section = (params?.section || "").replace(/-/g, " ");

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#111111]">Page not found</h2>
          <p className="text-sm text-[#6B7280] mt-1">
            There is no admin page called &ldquo;{section || "this"}&rdquo;. Use
            the menu on the left to find what you need.
          </p>
        </div>
        <Link href="/admin">
          <Button variant="primary">
            Go to Dashboard <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </Card>
    </div>
  );
}
