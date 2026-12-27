"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Mail } from "lucide-react";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, Select, Skeleton } from "@/components/admin/ui/primitives";
import { useAdminList } from "@/components/admin/useAdminList";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { listAdminContacts, updateAdminContactStatus, type ContactInquiry } from "@/lib/analyticsAndContactApi";

/** Messages sent from the contact and business-enquiry forms. */
export default function AdminContactsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery } = useAdminBrand();
  const [status, setStatus] = useState("NEW");
  const load = useCallback(() => listAdminContacts(status ? { status } : undefined), [status]);
  const { rows, loading, error, reload } = useAdminList<ContactInquiry>(load, "Could not load messages.");
  // A message without a storefront is for the whole company.
  const shown = useMemo(() => rows.filter((c) => !storeQuery || !c.store || c.store === storeQuery), [rows, storeQuery]);

  const toggle = async (c: ContactInquiry) => {
    const next = c.status === "RESOLVED" ? "NEW" : "RESOLVED";
    try {
      await updateAdminContactStatus(c.id, next);
      notify(next === "RESOLVED" ? "Marked as answered." : "Reopened.");
      await reload();
    } catch (err) {
      notify(errorText(err, "Could not update the message."), "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">Messages from the contact forms of your stores.</p>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40" aria-label="Message status">
          <option value="NEW">New</option>
          <option value="RESOLVED">Answered</option>
          <option value="">All messages</option>
        </Select>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : shown.length === 0 ? (
        !error && (
          <Card className="p-8 text-center text-sm text-[#6B7280]">
            {status === "NEW" ? "No new messages." : "No messages found."}
          </Card>
        )
      ) : (
        <div className="space-y-3">
          {shown.map((c) => (
            <Card key={c.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111111] break-words">{c.subject || "Message"}</div>
                  <div className="text-xs text-[#6B7280] break-words">
                    {c.name} • {c.email}
                    {c.store ? ` • ${storeLabel(c.store)}` : ""}
                    {c.createdAt ? ` • ${fmtDate(c.createdAt)}` : ""}
                  </div>
                </div>
                <StatusBadge status={c.status === "RESOLVED" ? "Completed" : "Pending"} />
              </div>
              <p className="text-sm text-[#374151] whitespace-pre-wrap break-words">{c.message}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`mailto:${c.email}?subject=${encodeURIComponent(`Re: ${c.subject || "your message"}`)}`}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium border border-[#E5E7EB] text-[#111111] hover:bg-[#F3F4F6]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Reply by email
                </a>
                <Button size="sm" onClick={() => toggle(c)}>
                  {c.status === "RESOLVED" ? "Reopen" : "Mark as answered"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
