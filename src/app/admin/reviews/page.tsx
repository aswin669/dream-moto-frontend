"use client";

import React, { useCallback, useState } from "react";
import { Check, Star, Trash2, X } from "lucide-react";
import { ErrorBanner, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, Select, Skeleton } from "@/components/admin/ui/primitives";
import { useAdminList } from "@/components/admin/useAdminList";
import { useConfirm } from "@/components/admin/useConfirm";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { deleteAdminReview, listAdminReviews, moderateAdminReview, type ProductReview } from "@/lib/reviewsApi";

const STATUS_TEXT: Record<string, string> = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" };

/** Product reviews: new ones wait here until they are approved. */
export default function AdminReviewsPage() {
  const { notify } = useAffiliateStore();
  const { storeQuery } = useAdminBrand();
  const { ask, dialog } = useConfirm();
  const [status, setStatus] = useState("PENDING");
  const load = useCallback(
    () => listAdminReviews({ store: storeQuery, status: status || undefined }),
    [storeQuery, status]
  );
  const { rows, loading, error, reload } = useAdminList<ProductReview>(load, "Could not load reviews.");

  const act = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      notify(done);
      await reload();
    } catch (err) {
      notify(errorText(err, "Could not update the review."), "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6B7280]">New reviews appear in the shop only after you approve them.</p>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40" aria-label="Review status">
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All reviews</option>
        </Select>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        !error && (
          <Card className="p-8 text-center text-sm text-[#6B7280]">
            {status === "PENDING" ? "No reviews are waiting for approval." : "No reviews found."}
          </Card>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {rows.map((r) => (
            <Card key={r.id} className="p-4 space-y-2.5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#6B7280] truncate">
                    {r.product?.name || "Product"}
                    {r.product?.store ? ` • ${storeLabel(r.product.store)}` : ""}
                  </div>
                  <div className="text-sm font-semibold text-[#111111]">{r.title || "Review"}</div>
                  <div className="text-xs text-[#6B7280]">
                    <span className="text-amber-500" aria-label={`${r.rating} out of 5 stars`}>
                      {"★".repeat(r.rating)}
                    </span>{" "}
                    {r.user?.name || r.authorName || "Customer"} • {r.createdAt ? fmtDate(r.createdAt) : ""}
                  </div>
                </div>
                <StatusBadge status={STATUS_TEXT[r.status] ?? r.status} />
              </div>
              <p className="text-sm text-[#374151] flex-1">{r.comment}</p>
              <div className="flex flex-wrap items-center gap-2">
                {r.status !== "APPROVED" && (
                  <Button size="sm" onClick={() => act(() => moderateAdminReview(r.id, { status: "APPROVED" }), "Review approved.")}>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Approve
                  </Button>
                )}
                {r.status !== "REJECTED" && (
                  <Button size="sm" onClick={() => act(() => moderateAdminReview(r.id, { status: "REJECTED" }), "Review rejected.")}>
                    <X className="w-3.5 h-3.5 text-red-600" />
                    Reject
                  </Button>
                )}
                {r.status === "APPROVED" && (
                  <Button
                    size="sm"
                    aria-pressed={!!r.isFeatured}
                    onClick={() =>
                      act(
                        () => moderateAdminReview(r.id, { isFeatured: !r.isFeatured }),
                        r.isFeatured ? "Removed from the home page." : "Shown on the home page."
                      )
                    }
                  >
                    <Star className={`w-3.5 h-3.5 ${r.isFeatured ? "fill-amber-400 text-amber-500" : ""}`} />
                    {r.isFeatured ? "On home page" : "Show on home page"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-red-600"
                  aria-label="Delete review"
                  onClick={() =>
                    ask({
                      title: "Delete this review?",
                      description: "It is removed for good. To only hide it from the shop, reject it instead.",
                      onConfirm: () => void act(() => deleteAdminReview(r.id), "Review deleted."),
                    })
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {dialog}
    </div>
  );
}
