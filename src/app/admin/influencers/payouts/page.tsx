"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ErrorBanner, Field, Pager, errorText, fmtDate } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { PayoutDialog } from "@/components/admin/PayoutDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, ConfirmDialog, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { cancelPayout, listPayouts, markPayoutPaid, type PageMeta } from "@/lib/adminAffiliateApi";
import { formatINR } from "@/lib/utils";
import { label, type Payout, type PayoutStatus } from "@/types/affiliate";

const LIMIT = 25;
const EMPTY_META: PageMeta = { page: 1, limit: LIMIT, total: 0, totalPages: 1 };

export default function PayoutsPage() {
  const { notify } = useAffiliateStore();
  const { can } = useAdminBrand();
  const canPay = can("affiliate.payouts");

  const [rows, setRows] = useState<Payout[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | PayoutStatus>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [paying, setPaying] = useState<Payout | null>(null);
  const [cancelling, setCancelling] = useState<Payout | null>(null);
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setPage(1), [status]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listPayouts({ status: status || undefined, page, limit: LIMIT });
      setRows(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(errorText(err, "Could not load payouts."));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const replace = (p: Payout) => setRows((prev) => prev.map((r) => (r.id === p.id ? p : r)));

  const confirmPaid = async () => {
    if (!paying) return;
    setBusy(true);
    try {
      replace(await markPayoutPaid(paying.id, utr.trim()));
      notify(`${paying.reference} marked as paid.`);
      setPaying(null);
    } catch (err) {
      notify(errorText(err, "Could not update the payout."), "error");
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      replace(await cancelPayout(cancelling.id));
      notify(`${cancelling.reference} cancelled; its commissions can be paid again.`);
      setCancelling(null);
    } catch (err) {
      notify(errorText(err, "Could not cancel the payout."), "error");
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<Payout>[] = [
    {
      key: "ref",
      header: "Payout",
      render: (p) => (
        <div>
          <div className="font-mono text-xs font-semibold">{p.reference}</div>
          <div className="text-[11px] text-[#6B7280]">{fmtDate(p.createdAt)}</div>
        </div>
      ),
    },
    {
      key: "influencer",
      header: "Influencer",
      render: (p) => (
        <Link href={`/admin/influencers/${p.influencerId}`} className="text-sm hover:text-[#ED1F24]">
          {p.influencerName}
        </Link>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortable: true,
      sortValue: (p) => p.amount,
      render: (p) => (
        <div className="text-right">
          <div className="font-semibold tabular-nums">{formatINR(p.amount)}</div>
          <div className="text-[11px] text-[#6B7280]">
            {p.commissionIds.length} commission{p.commissionIds.length === 1 ? "" : "s"}
          </div>
        </div>
      ),
    },
    {
      key: "method",
      header: "Method",
      render: (p) => (
        <div>
          <div className="text-sm">{label(p.method)}</div>
          {p.transactionRef && <div className="font-mono text-[11px] text-[#4B5563]">{p.transactionRef}</div>}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <div className="space-y-0.5">
          <StatusBadge status={p.status === "CANCELLED" ? "Reversed" : label(p.status)} />
          {p.paidAt && <div className="text-[11px] text-[#6B7280]">Paid {fmtDate(p.paidAt)}</div>}
          {p.notes && <div className="text-[11px] text-[#6B7280] max-w-[220px]">{p.notes}</div>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (p) =>
        canPay && p.status === "PENDING" ? (
          <div className="inline-flex gap-1.5">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setUtr(p.transactionRef ?? "");
                setPaying(p);
              }}
            >
              Mark paid
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCancelling(p)}>
              Cancel
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | PayoutStatus)}
          className="w-full sm:w-44"
        >
          <option value="">All payouts</option>
          <option value="PENDING">Pending</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </Select>
        {canPay && (
          <Button variant="primary" onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4" />
            New Payout
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(p) => p.id}
        pageSize={LIMIT}
        loading={loading}
        emptyTitle="No payouts yet"
        emptyDescription="Pay approved commissions from here."
      />
      <Pager meta={meta} onPage={setPage} />

      <PayoutDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={() => void load()} />

      <ConfirmDialog
        open={paying !== null}
        onClose={() => setPaying(null)}
        onConfirm={confirmPaid}
        title={`Mark ${paying?.reference ?? ""} as paid`}
        description={`Confirm that ${formatINR(paying?.amount ?? 0)} was sent to ${paying?.influencerName ?? ""}.`}
        confirmLabel="Mark paid"
        confirmDisabled={busy || utr.trim().length < 3}
      >
        <Field label="UTR / transaction reference *">
          <Input value={utr} onChange={(e) => setUtr(e.target.value)} maxLength={120} />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={confirmCancel}
        title={`Cancel ${cancelling?.reference ?? ""}?`}
        description="The commissions in it go back to approved and can be paid in another payout."
        confirmLabel="Cancel payout"
        confirmVariant="danger"
        confirmDisabled={busy}
      />
    </div>
  );
}
