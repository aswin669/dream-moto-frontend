"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Search, Undo2 } from "lucide-react";
import { ErrorBanner, Field, Pager, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { DataTable, type ColumnDef } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, ConfirmDialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  approveCommission,
  approveDueCommissions,
  listCommissions,
  rangeToQuery,
  reverseCommission,
  type PageMeta,
} from "@/lib/adminAffiliateApi";
import { formatINR } from "@/lib/utils";
import { label, type Commission, type CommissionStatus } from "@/types/affiliate";

const LIMIT = 25;
const EMPTY_META: PageMeta = { page: 1, limit: LIMIT, total: 0, totalPages: 1 };

/** Why a pending commission is not payable yet. */
function pendingNote(c: Commission): string | null {
  if (c.status !== "PENDING") return null;
  if (c.orderStatus === "CANCELLED") return "Order cancelled";
  if (c.orderStatus !== "DELIVERED") return "Waiting for delivery";
  if (!["PAID", "PARTIALLY_REFUNDED"].includes(c.paymentStatus)) return "Waiting for payment";
  if (c.lockUntil && new Date(c.lockUntil).getTime() > Date.now())
    return `Return window until ${fmtDate(c.lockUntil)}`;
  return "Due for approval";
}

export default function CommissionsPage() {
  const { notify, dateRange } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const canWrite = can("influencers.write");

  const [rows, setRows] = useState<Commission[]>([]);
  const [meta, setMeta] = useState<PageMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | CommissionStatus>("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reversing, setReversing] = useState<Commission | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchDraft]);
  useEffect(() => setPage(1), [status, storeQuery, dateRange]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCommissions({
        ...rangeToQuery(dateRange),
        status: status || undefined,
        store: storeQuery,
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      setRows(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(errorText(err, "Could not load commissions."));
    } finally {
      setLoading(false);
    }
  }, [dateRange, status, storeQuery, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const replace = (c: Commission) => setRows((prev) => prev.map((r) => (r.id === c.id ? c : r)));

  const approve = async (c: Commission) => {
    setBusy(c.id);
    try {
      replace(await approveCommission(c.id));
      notify(`Commission on ${c.orderNumber} approved.`);
    } catch (err) {
      notify(errorText(err, "Could not approve."), "error");
    } finally {
      setBusy(null);
    }
  };

  const confirmReverse = async () => {
    if (!reversing) return;
    setBusy(reversing.id);
    try {
      replace(await reverseCommission(reversing.id, reason.trim()));
      notify(`Commission on ${reversing.orderNumber} reversed.`);
      setReversing(null);
    } catch (err) {
      notify(errorText(err, "Could not reverse."), "error");
    } finally {
      setBusy(null);
    }
  };

  const runApproval = async () => {
    setBusy("job");
    try {
      const n = await approveDueCommissions();
      notify(n ? `${n} commission${n === 1 ? "" : "s"} approved.` : "Nothing was due for approval.");
      if (n) void load();
    } catch (err) {
      notify(errorText(err, "Could not run the approval."), "error");
    } finally {
      setBusy(null);
    }
  };

  const columns: ColumnDef<Commission>[] = [
    {
      key: "order",
      header: "Order",
      render: (c) => (
        <div>
          <div className="font-mono text-xs font-semibold">{c.orderNumber}</div>
          <div className="text-[11px] text-[#6B7280]">
            {fmtDate(c.createdAt)} · {storeLabel(c.store)}
          </div>
        </div>
      ),
    },
    {
      key: "influencer",
      header: "Influencer",
      render: (c) => (
        <Link href={`/admin/influencers/${c.influencerId}`} className="hover:text-[#ED1F24]">
          <div className="text-sm font-medium">{c.influencerName}</div>
          <div className="text-[11px] text-[#6B7280]">
            {c.source === "COUPON" ? `Coupon ${c.couponCode ?? ""}` : "Referral link"}
          </div>
        </Link>
      ),
    },
    {
      key: "base",
      header: "Base",
      align: "right",
      render: (c) => (
        <div className="tabular-nums text-sm">
          {formatINR(c.baseAmount)}
          {c.refundedAmount > 0 && (
            <div className="text-[11px] text-red-600">Refunded {formatINR(c.refundedAmount)}</div>
          )}
        </div>
      ),
    },
    { key: "rate", header: "Rate", align: "right", render: (c) => <span className="tabular-nums">{c.rate}%</span> },
    {
      key: "amount",
      header: "Commission",
      align: "right",
      sortable: true,
      sortValue: (c) => c.amount,
      render: (c) => <span className="font-semibold tabular-nums text-[#ED1F24]">{formatINR(c.amount)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (c) => (
        <div className="space-y-0.5">
          <StatusBadge status={label(c.status)} />
          {pendingNote(c) && <div className="text-[11px] text-[#6B7280]">{pendingNote(c)}</div>}
          {c.status === "REVERSED" && c.reversedReason && (
            <div className="text-[11px] text-red-600 max-w-[200px]">{c.reversedReason}</div>
          )}
          {c.payoutReference && <div className="text-[11px] font-mono text-[#4B5563]">{c.payoutReference}</div>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (c) =>
        canWrite && (c.status === "PENDING" || c.status === "APPROVED") ? (
          <div className="inline-flex gap-1.5">
            {c.status === "PENDING" && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy === c.id}
                onClick={() => approve(c)}
                title="Approve now, without waiting for the return window"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy === c.id}
              onClick={() => {
                setReason("");
                setReversing(c);
              }}
            >
              <Undo2 className="w-3.5 h-3.5" />
              Reverse
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5 pointer-events-none" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Order number, influencer or code..."
              className="pl-9"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as "" | CommissionStatus)}
            className="w-full sm:w-40"
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="PAID">Paid</option>
            <option value="REVERSED">Reversed</option>
          </Select>
        </div>
        {canWrite && (
          <Button variant="outline" onClick={runApproval} disabled={busy === "job"}>
            <Clock className="w-4 h-4" />
            Approve due now
          </Button>
        )}
      </div>

      <p className="text-xs text-[#6B7280]">
        Commissions stay pending until the order is delivered and paid and the return window has passed; an
        hourly job then approves them. Cancelled orders reverse the commission and refunds reduce it.
      </p>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(c) => c.id}
        pageSize={LIMIT}
        loading={loading}
        emptyTitle="No commissions in this period"
        emptyDescription="Commissions are created when a referred order is placed."
      />
      <Pager meta={meta} onPage={setPage} />

      <ConfirmDialog
        open={reversing !== null}
        onClose={() => setReversing(null)}
        onConfirm={confirmReverse}
        title={`Reverse commission on ${reversing?.orderNumber ?? ""}`}
        description="The influencer will not be paid for this order. If it is in a pending payout it is taken out."
        confirmLabel="Reverse"
        confirmVariant="danger"
        confirmDisabled={reason.trim().length < 3 || busy === reversing?.id}
      >
        <Field label="Reason *">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} />
        </Field>
      </ConfirmDialog>
    </div>
  );
}
