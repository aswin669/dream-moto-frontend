"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Dialog, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAdminList } from "@/components/admin/useAdminList";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { decideReturn, listAdminReturns, type AdminReturn, type ReturnDecision } from "@/lib/adminOrdersApi";
import { formatINR } from "@/lib/utils";

const STATUS_TEXT: Record<string, string> = {
  REQUESTED: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
};

const DECISION: Record<ReturnDecision, { title: string; button: string; hint: string }> = {
  APPROVED: { title: "Approve this return?", button: "Approve", hint: "The customer is emailed that the return is accepted." },
  REJECTED: { title: "Reject this return?", button: "Reject", hint: "The customer is emailed your note." },
  COMPLETED: {
    title: "Is the product back with you?",
    button: "Mark completed",
    hint: "This does not send money or change stock: refund the customer from the order.",
  },
};

/** Customers' requests to send a delivered order back. */
export default function AdminReturnsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const canDecide = can("orders.update");
  const [status, setStatus] = useState("REQUESTED");
  const load = useCallback(() => listAdminReturns({ store: storeQuery, status: status || undefined }), [storeQuery, status]);
  const { rows, loading, error, reload } = useAdminList<AdminReturn>(load, "Could not load returns.");
  const [deciding, setDeciding] = useState<{ row: AdminReturn; to: ReturnDecision } | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const open = (row: AdminReturn, to: ReturnDecision) => {
    setNote("");
    setDeciding({ row, to });
  };
  const decide = async () => {
    if (!deciding) return;
    setSaving(true);
    try {
      await decideReturn(deciding.row.id, deciding.to, note.trim());
      notify(`Return for ${deciding.row.order.orderNumber}: ${STATUS_TEXT[deciding.to].toLowerCase()}.`);
      setDeciding(null);
      await reload();
    } catch (err) {
      notify(errorText(err, "Could not update the return."), "error");
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<AdminReturn>[] = [
    {
      key: "order",
      header: "Order",
      render: (r) => (
        <Link href={`/admin/orders?order=${r.orderId}`} className="text-sm font-semibold hover:text-[#ED1F24]">
          {r.order.orderNumber}
          <span className="block text-xs font-normal text-[#6B7280]">
            {storeLabel(r.order.store)} • {formatINR(r.order.total)}
          </span>
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (r) => (
        <span className="text-sm">
          {r.order.customerName}
          <span className="block text-xs text-[#6B7280]">{r.order.customerPhone}</span>
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (r) => (
        <span className="block max-w-xs text-sm break-words">
          {r.reason}
          {r.details && <span className="block text-xs text-[#6B7280]">{r.details}</span>}
          {r.adminNote && <span className="block text-xs text-[#6B7280]">Your note: {r.adminNote}</span>}
        </span>
      ),
    },
    { key: "date", header: "Asked on", render: (r) => <span className="text-xs">{fmtDate(r.createdAt)}</span> },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={STATUS_TEXT[r.status]} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) =>
        !canDecide || r.status === "REJECTED" || r.status === "COMPLETED" ? null : (
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="primary" onClick={() => open(r, r.status === "REQUESTED" ? "APPROVED" : "COMPLETED")}>
              {r.status === "REQUESTED" ? "Approve" : "Product received"}
            </Button>
            <Button size="sm" onClick={() => open(r, "REJECTED")}>
              Reject
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">Customers can ask for a return within 7 days of delivery. Refund them from the order.</p>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40" aria-label="Return status">
          <option value="REQUESTED">New requests</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="COMPLETED">Completed</option>
          <option value="">All returns</option>
        </Select>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        pageSize={15}
        loading={loading}
        emptyTitle={status === "REQUESTED" ? "No new return requests" : "No returns"}
        emptyDescription="Requests made from the customer's order list appear here."
      />

      {deciding && (
        <Dialog
          open
          onClose={() => setDeciding(null)}
          title={DECISION[deciding.to].title}
          description={`${deciding.row.order.orderNumber} — ${deciding.row.reason}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-3">
            <p className="text-sm text-[#374151]">{DECISION[deciding.to].hint}</p>
            <label className="block text-xs font-medium text-[#374151]">
              Note to the customer (optional)
              <Textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
            </label>
            <div className="flex justify-end gap-2.5">
              <Button onClick={() => setDeciding(null)} disabled={saving}>
                Cancel
              </Button>
              <Button variant={deciding.to === "REJECTED" ? "danger" : "primary"} onClick={decide} disabled={saving}>
                {saving ? "Saving…" : DECISION[deciding.to].button}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
