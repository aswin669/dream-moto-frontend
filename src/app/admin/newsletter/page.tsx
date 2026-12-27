"use client";

import React, { useCallback } from "react";
import { Download } from "lucide-react";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { Button } from "@/components/admin/ui/primitives";
import { useAdminList } from "@/components/admin/useAdminList";
import { useConfirm } from "@/components/admin/useConfirm";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  deleteNewsletterSubscriber,
  listNewsletterSubscribers,
  type NewsletterSubscriber,
} from "@/lib/analyticsAndContactApi";

/** Email addresses left in the newsletter boxes of the stores. */
export default function AdminNewsletterPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const { ask, dialog } = useConfirm();
  const load = useCallback(() => listNewsletterSubscribers(storeQuery), [storeQuery]);
  const { rows, loading, error, reload } = useAdminList<NewsletterSubscriber>(load, "Could not load subscribers.");

  const download = () => {
    const lines = ["email,store,subscribed", ...rows.map((r) => `${r.email},${r.store},${r.createdAt.slice(0, 10)}`)];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv" }));
    link.download = "newsletter-subscribers.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };

  const columns: ColumnDef<NewsletterSubscriber>[] = [
    { key: "email", header: "Email", render: (r) => <span className="text-sm break-all">{r.email}</span> },
    { key: "store", header: "Storefront", render: (r) => <span className="text-xs">{storeLabel(r.store)}</span> },
    { key: "date", header: "Subscribed", render: (r) => <span className="text-xs">{fmtDate(r.createdAt)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) =>
        can("customers.write") && (
          <Button
            size="sm"
            onClick={() =>
              ask({
                title: "Remove this subscriber?",
                description: r.email,
                confirmLabel: "Remove",
                onConfirm: async () => {
                  try {
                    await deleteNewsletterSubscriber(r.id);
                    notify("Subscriber removed.");
                    await reload();
                  } catch (err) {
                    notify(errorText(err, "Could not remove the subscriber."), "error");
                  }
                },
              })
            }
          >
            Remove
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">People who asked for news from your stores.</p>
        <Button onClick={download} disabled={rows.length === 0}>
          <Download className="w-4 h-4" />
          Download CSV
        </Button>
      </div>
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        pageSize={20}
        loading={loading}
        emptyTitle="No subscribers yet"
        emptyDescription="Addresses entered in the newsletter boxes appear here."
      />
      {dialog}
    </div>
  );
}
