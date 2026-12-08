"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button, Dialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { formatINR } from "@/lib/utils";
import type { PaymentMethod } from "@/types/affiliate";

export function PayoutDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { influencers, commissions, createPayout } = useAffiliateStore();

  const approvedByInfluencer = useMemo(() => {
    const map: Record<string, typeof commissions> = {};
    commissions
      .filter((c) => c.status === "Approved")
      .forEach((c) => {
        if (!map[c.influencerId]) map[c.influencerId] = [];
        map[c.influencerId].push(c);
      });
    return map;
  }, [commissions]);

  const eligibleInfluencers = influencers.filter(
    (inf) => (approvedByInfluencer[inf.id] || []).length > 0
  );

  const [influencerId, setInfluencerId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    const firstId = eligibleInfluencers[0]?.id || influencers[0]?.id || "";
    setInfluencerId(firstId);
    setSelectedIds((approvedByInfluencer[firstId] || []).map((c) => c.id));
    setPaymentMethod("UPI");
    setPaymentReference("");
    setNotes("");
  }, [open]);

  const handleInfluencerChange = (id: string) => {
    setInfluencerId(id);
    setSelectedIds((approvedByInfluencer[id] || []).map((c) => c.id));
  };

  const availableCommissions = approvedByInfluencer[influencerId] || [];

  const toggleCommission = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const previewTotal = availableCommissions
    .filter((c) => selectedIds.includes(c.id))
    .reduce((sum, c) => sum + c.commissionAmount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIds.length) return;
    createPayout({
      influencerId,
      commissionIds: selectedIds,
      paymentMethod,
      paymentReference,
      notes,
      markCompleted: true,
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Manual Payout"
      description="Admin-managed settlement: select approved commissions and record your UPI / bank transfer reference."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Influencer *
          </label>
          <Select
            value={influencerId}
            onChange={(e) => handleInfluencerChange(e.target.value)}
          >
            {influencers.map((inf) => {
              const count = (approvedByInfluencer[inf.id] || []).length;
              return (
                <option key={inf.id} value={inf.id}>
                  {inf.name} — {count} approved commission{count === 1 ? "" : "s"}
                </option>
              );
            })}
          </Select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1.5">
            Select Approved Commissions ({selectedIds.length} selected)
          </label>
          {availableCommissions.length === 0 ? (
            <div className="p-4 rounded-lg border border-dashed border-[#D1D5DB] text-xs text-[#6B7280] text-center">
              No approved unpaid commissions available for this influencer.
            </div>
          ) : (
            <div className="border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB] max-h-44 overflow-y-auto">
              {availableCommissions.map((c) => {
                const checked = selectedIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex items-center justify-between px-3.5 py-2.5 hover:bg-[#F8F9FA] cursor-pointer text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCommission(c.id)}
                        className="rounded border-[#D1D5DB] accent-[#ED1F24]"
                      />
                      <div>
                        <span className="font-semibold text-[#111111]">{c.id}</span>
                        <span className="text-[#6B7280] ml-2">Order #{c.orderNumber}</span>
                      </div>
                    </div>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatINR(c.commissionAmount)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Payout Summary Preview */}
        <div className="p-3.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between">
          <div>
            <p className="text-xs text-[#6B7280]">Payout Summary Preview</p>
            <p className="text-xs text-[#111111] mt-0.5">
              {selectedIds.length} approved commission{selectedIds.length === 1 ? "" : "s"} will be marked Paid
            </p>
          </div>
          <div className="text-lg font-bold text-[#111111] tabular-nums">
            {formatINR(previewTotal)}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Payment Method *
            </label>
            <Select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              <option value="UPI">UPI Transfer</option>
              <option value="Bank Transfer">Bank Transfer (NEFT / IMPS)</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              UPI / Bank Reference (UTR) *
            </label>
            <Input
              required
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. UTR-434512908112"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Settlement Notes
          </label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional bank or cycle settlement note..."
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={selectedIds.length === 0}>
            Mark as Paid &amp; Record Payout
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
