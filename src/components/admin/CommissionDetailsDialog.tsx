"use client";

import React from "react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Dialog } from "@/components/admin/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { Commission, Influencer } from "@/types/affiliate";

export function CommissionDetailsDialog({
  commission,
  influencer,
  onClose,
  onApprove,
  onHold,
  onReverse,
}: {
  commission: Commission | null;
  influencer?: Influencer;
  onClose: () => void;
  onApprove?: (c: Commission) => void;
  onHold?: (c: Commission) => void;
  onReverse?: (c: Commission) => void;
}) {
  if (!commission) return null;

  return (
    <Dialog
      open={!!commission}
      onClose={onClose}
      title={`Commission ${commission.id}`}
      description={`Order #${commission.orderNumber} • ${commission.storefront}`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB]">
          <div>
            <p className="text-xs text-[#6B7280]">Influencer</p>
            <p className="font-semibold text-[#111111]">{influencer?.name || "Unknown"}</p>
            <p className="text-xs text-[#6B7280] font-mono">{influencer?.referralCode}</p>
          </div>
          <StatusBadge status={commission.status} />
        </div>

        <div className="border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB]">
          <div className="flex justify-between px-4 py-2.5">
            <span className="text-[#6B7280]">Order Number</span>
            <span className="font-mono font-medium text-[#111111]">{commission.orderNumber}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5 gap-4">
            <span className="text-[#6B7280] shrink-0">Items</span>
            <span className="text-right text-[#111111]">{commission.productSummary}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span className="text-[#6B7280]">Order Amount</span>
            <span className="font-medium tabular-nums">{formatINR(commission.orderAmount)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span className="text-[#6B7280]">Commission Rate</span>
            <span className="font-medium tabular-nums">{commission.commissionRate}%</span>
          </div>
          <div className="flex justify-between px-4 py-3 bg-[#F8F9FA] font-semibold">
            <span className="text-[#111111]">Commission Amount</span>
            <span className="text-[#ED1F24] tabular-nums">
              {formatINR(commission.commissionAmount)}
            </span>
          </div>
        </div>

        {commission.payoutId && (
          <div className="text-xs text-[#6B7280] bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
            Settled in payout reference: <strong className="text-emerald-800">{commission.payoutId}</strong>
          </div>
        )}

        {commission.reversalReason && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
            <strong>Reversal Reason:</strong> {commission.reversalReason}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
          {commission.status === "Pending" && onApprove && (
            <Button variant="primary" size="sm" onClick={() => onApprove(commission)}>
              Approve Commission
            </Button>
          )}
          {(commission.status === "Pending" || commission.status === "Approved") && onHold && (
            <Button variant="outline" size="sm" onClick={() => onHold(commission)}>
              Put On Hold
            </Button>
          )}
          {commission.status !== "Reversed" && commission.status !== "Paid" && onReverse && (
            <Button variant="danger" size="sm" onClick={() => onReverse(commission)}>
              Reverse
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
