"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Field, errorText, fmtDate } from "@/components/admin/affiliate/shared";
import { Button, Dialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { createPayout, listCommissions, listInfluencers } from "@/lib/adminAffiliateApi";
import { formatINR } from "@/lib/utils";
import type { Commission, Influencer, Payout, PayoutMethod } from "@/types/affiliate";

/** Pays a set of approved commissions for one influencer. */
export function PayoutDialog({
  open,
  onClose,
  influencerId: fixedInfluencerId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  influencerId?: string;
  onSaved?: (payout: Payout) => void;
}) {
  const { notify } = useAffiliateStore();
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [influencerId, setInfluencerId] = useState("");
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<PayoutMethod>("UPI");
  const [transactionRef, setTransactionRef] = useState("");
  const [notes, setNotes] = useState("");
  const [markPaid, setMarkPaid] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setInfluencerId(fixedInfluencerId ?? "");
    setMethod("UPI");
    setTransactionRef("");
    setNotes("");
    setMarkPaid(true);
    setError(null);
    if (!fixedInfluencerId) {
      listInfluencers({ limit: 100 })
        .then((res) => setInfluencers(res.data.filter((i) => (i.stats?.approved ?? 0) > 0)))
        .catch(() => setInfluencers([]));
    }
  }, [open, fixedInfluencerId]);

  useEffect(() => {
    setCommissions([]);
    setSelected(new Set());
    if (!open || !influencerId) return;
    setLoadingList(true);
    listCommissions({ influencerId, status: "APPROVED", limit: 100 })
      .then((res) => {
        const payable = res.data.filter((c) => !c.payoutId);
        setCommissions(payable);
        setSelected(new Set(payable.map((c) => c.id)));
      })
      .catch((err) => setError(errorText(err, "Could not load approved commissions.")))
      .finally(() => setLoadingList(false));
  }, [open, influencerId]);

  const total = useMemo(
    () => commissions.filter((c) => selected.has(c.id)).reduce((s, c) => s + c.amount, 0),
    [commissions, selected]
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    setError(null);
    if (!influencerId) return setError("Choose an influencer.");
    if (selected.size === 0) return setError("Select at least one commission.");
    if (markPaid && transactionRef.trim().length < 3)
      return setError("Enter the UTR / transaction reference of the transfer.");
    setSaving(true);
    try {
      const payout = await createPayout({
        influencerId,
        commissionIds: Array.from(selected),
        method,
        transactionRef: transactionRef.trim() || null,
        notes: notes.trim() || null,
        markPaid,
      });
      notify(`Payout ${payout.reference} for ${formatINR(payout.amount)} recorded.`);
      onSaved?.(payout);
      onClose();
    } catch (err) {
      setError(errorText(err, "Could not create the payout."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New payout"
      description="Only approved commissions can be paid. Record the transfer now, or save it as pending."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {!fixedInfluencerId && (
          <Field label="Influencer">
            <Select value={influencerId} onChange={(e) => setInfluencerId(e.target.value)}>
              <option value="">Choose…</option>
              {influencers.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} — {formatINR(i.stats?.approved ?? 0)} approved
                </option>
              ))}
            </Select>
          </Field>
        )}

        {influencerId && (
          <div className="border border-[#E5E7EB] rounded-lg max-h-64 overflow-y-auto">
            {loadingList ? (
              <p className="p-4 text-sm text-[#6B7280]">Loading…</p>
            ) : commissions.length === 0 ? (
              <p className="p-4 text-sm text-[#6B7280]">No approved commissions waiting for payment.</p>
            ) : (
              <table className="w-full text-sm">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-3 py-2 w-8">
                        <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {c.orderNumber}
                        <div className="sm:hidden font-sans text-[#6B7280]">{fmtDate(c.createdAt)}</div>
                      </td>
                      <td className="max-sm:hidden px-3 py-2 text-xs text-[#6B7280]">{fmtDate(c.createdAt)}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium">{formatINR(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value as PayoutMethod)}>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank transfer (NEFT/IMPS)</option>
              <option value="OTHER">Other</option>
            </Select>
          </Field>
          <Field label={markPaid ? "UTR / transaction reference *" : "UTR / transaction reference"}>
            <Input value={transactionRef} onChange={(e) => setTransactionRef(e.target.value)} maxLength={120} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-[#374151]">
          <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} />
          The money has been sent (mark commissions as paid)
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-sm">
            Total: <strong className="tabular-nums">{formatINR(total)}</strong> ({selected.size} commission
            {selected.size === 1 ? "" : "s"})
          </span>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} disabled={saving || selected.size === 0}>
              {saving ? "Saving…" : markPaid ? "Record paid payout" : "Save as pending"}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
