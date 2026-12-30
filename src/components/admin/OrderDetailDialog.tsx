"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, RefreshCw, RotateCcw } from "lucide-react";
import { ShipmentPanel } from "@/components/admin/ShipmentPanel";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Dialog, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import {
  createOrderRefund,
  downloadOrderInvoice,
  getAdminOrderById,
  processOrderRefund,
  rejectOrderRefund,
  saveBlob,
  updateAdminOrderStatus,
} from "@/lib/adminOrdersApi";
import { STOREFRONT_OPTIONS } from "@/types/category";
import type { AdminOrderDetail, OrderRefund } from "@/types/order";

const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];
/** Statuses an admin may set by hand; refunded states come from refunds. */
const EDITABLE_PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED"];
const REFUND_PAYMENT_STATES = ["REFUNDED", "PARTIALLY_REFUNDED"];

const money = (n: number | undefined | null) =>
  `₹${Number(n ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const when = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const label = (s: string) => s.replace(/_/g, " ");
/** Order status as shown: PENDING is an ONLINE order waiting for its payment. */
const orderLabel = (s: string) => (s === "PENDING" ? "Awaiting payment" : label(s));

interface TimelineEntry {
  at: string;
  title: string;
  detail?: string | null;
  tone: "neutral" | "good" | "bad";
}

export function OrderDetailDialog({
  orderId,
  onClose,
  onChanged,
  notify,
}: {
  orderId: string | null;
  onClose: () => void;
  /** Called after anything on the order changed, to refresh the list. */
  onChanged: () => void;
  notify: (message: string, kind?: "success" | "error") => void;
}) {
  const { can } = useAdminBrand();
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // fulfilment form
  const [orderStatus, setOrderStatus] = useState("CONFIRMED");
  const [paymentStatus, setPaymentStatus] = useState("PENDING");
  const [courier, setCourier] = useState("");
  const [awb, setAwb] = useState("");
  const [stage, setStage] = useState("1");
  const [cancelReason, setCancelReason] = useState("");

  // new refund form
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [restockQty, setRestockQty] = useState<Record<string, string>>({});

  // processing a refund
  const [processing, setProcessing] = useState<OrderRefund | null>(null);
  const [processMethod, setProcessMethod] = useState<"" | "GATEWAY" | "MANUAL">("");
  const [processReference, setProcessReference] = useState("");

  const load = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const detail = await getAdminOrderById(orderId);
      setOrder(detail);
      setOrderStatus(detail.orderStatus);
      setPaymentStatus(detail.paymentStatus);
      setCourier(detail.courier || "");
      setAwb(detail.awb || "");
      setStage(String(detail.currentStage ?? 1));
      setCancelReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load the order.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    setOrder(null);
    setRefundOpen(false);
    setProcessing(null);
    if (orderId) load();
  }, [orderId, load]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Something went wrong.", "error");
    } finally {
      setBusy(null);
    }
  };

  const paid = order ? ["PAID", "PARTIALLY_REFUNDED"].includes(order.paymentStatus) : false;
  const canRefund = can("orders.refund");
  const canUpdate = can("orders.update");
  const cancelled = order?.orderStatus === "CANCELLED";

  // Units of each line already claimed by refunds that were not rejected.
  const claimed = useMemo(() => {
    const out = new Map<string, number>();
    for (const r of order?.refunds ?? []) {
      if (r.status === "REJECTED") continue;
      for (const line of r.restockItems) {
        out.set(line.orderItemId, (out.get(line.orderItemId) ?? 0) + line.qty);
      }
    }
    return out;
  }, [order]);

  const timeline = useMemo<TimelineEntry[]>(() => {
    if (!order) return [];
    const entries: TimelineEntry[] = [];
    for (const e of order.statusHistory) {
      entries.push({
        at: e.createdAt,
        title: e.fromStatus ? `${label(e.fromStatus)} → ${label(e.toStatus)}` : `Order ${label(e.toStatus).toLowerCase()}`,
        detail: [e.actor === "ADMIN" ? e.adminName || "Admin" : e.actor.toLowerCase(), e.note]
          .filter(Boolean)
          .join(" · "),
        tone: e.toStatus === "CANCELLED" ? "bad" : "neutral",
      });
    }
    for (const p of order.payments) {
      entries.push({
        at: p.createdAt,
        title: `Online payment started (${money(p.amount)})`,
        detail: p.gatewayOrderId,
        tone: "neutral",
      });
      if (p.status === "PAID") {
        entries.push({ at: p.updatedAt, title: "Payment received", detail: p.gatewayPaymentId, tone: "good" });
      } else if (p.failureReason) {
        entries.push({ at: p.updatedAt, title: "Payment attempt failed", detail: p.failureReason, tone: "bad" });
      }
    }
    for (const r of order.refunds) {
      entries.push({
        at: r.createdAt,
        title: `Refund of ${money(r.amount)} requested`,
        detail: [r.requestedByName, r.reason].filter(Boolean).join(" · "),
        tone: "neutral",
      });
      if (r.processedAt && r.status !== "PENDING") {
        entries.push({
          at: r.processedAt,
          title: r.status === "REJECTED" ? `Refund of ${money(r.amount)} rejected` : `Refund of ${money(r.amount)} paid`,
          detail: [r.processedByName, r.method && label(r.method).toLowerCase(), r.reference || r.gatewayRefundId, r.note]
            .filter(Boolean)
            .join(" · "),
          tone: r.status === "REJECTED" ? "neutral" : "good",
        });
      }
    }
    return entries.sort((a, b) => a.at.localeCompare(b.at));
  }, [order]);

  if (!orderId) return null;

  const storeLabel = order
    ? STOREFRONT_OPTIONS.find((o) => o.value === order.store)?.label || order.store
    : "";

  const saveFulfilment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    run("status", async () => {
      await updateAdminOrderStatus(order.id, {
        orderStatus: orderStatus !== order.orderStatus ? orderStatus : undefined,
        paymentStatus:
          paymentStatus !== order.paymentStatus && !REFUND_PAYMENT_STATES.includes(order.paymentStatus)
            ? paymentStatus
            : undefined,
        courier: courier.trim() || undefined,
        awb: awb.trim() || undefined,
        currentStage: Number(stage) || undefined,
        cancelReason: orderStatus === "CANCELLED" && cancelReason.trim() ? cancelReason.trim() : undefined,
      });
      notify(`Order ${order.orderNumber} updated.`);
      await load();
      onChanged();
    });
  };

  const openRefundForm = () => {
    if (!order) return;
    setRefundAmount(String(order.refundableAmount));
    setRefundReason("");
    setRestockQty({});
    setRefundOpen(true);
  };

  const submitRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const restockItems = Object.entries(restockQty)
      .map(([orderItemId, qty]) => ({ orderItemId, qty: Number(qty) || 0 }))
      .filter((l) => l.qty > 0);
    run("refund", async () => {
      await createOrderRefund(order.id, {
        amount: Number(refundAmount),
        reason: refundReason.trim(),
        restockItems,
      });
      notify("Refund created. Process it to pay the customer.");
      setRefundOpen(false);
      await load();
      onChanged();
    });
  };

  const submitProcess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !processing) return;
    run(`process:${processing.id}`, async () => {
      const done = await processOrderRefund(order.id, processing.id, {
        method: processMethod || undefined,
        reference: processReference.trim() || undefined,
      });
      notify(
        done.method === "GATEWAY"
          ? `Refund sent through the payment gateway (${done.gatewayRefundId}).`
          : "Refund recorded as paid."
      );
      setProcessing(null);
      await load();
      onChanged();
    });
  };

  const reject = (refund: OrderRefund) =>
    run(`reject:${refund.id}`, async () => {
      await rejectOrderRefund(order!.id, refund.id);
      notify("Refund rejected.");
      await load();
      onChanged();
    });

  const invoice = () =>
    run("invoice", async () => {
      const { blob, filename } = await downloadOrderInvoice(order!.id);
      saveBlob(blob, filename || `${order!.orderNumber}.pdf`);
      await load();
    });

  const paidOnline = order?.payments.some((p) => p.status === "PAID");

  return (
    <Dialog
      open={Boolean(orderId)}
      onClose={() => !busy && onClose()}
      title={order ? `Order ${order.orderNumber}` : "Order"}
      description={
        order
          ? `${storeLabel} · placed ${when(order.createdAt)}${order.invoiceNumber ? ` · ${order.invoiceNumber}` : ""}`
          : undefined
      }
      maxWidth="max-w-4xl"
    >
      {loading && !order ? (
        <div className="py-10 text-center text-sm text-[#6B7280]">Loading order…</div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <Button size="sm" onClick={load}>
            Retry
          </Button>
        </div>
      ) : order ? (
        <div className="space-y-6">
          {/* Summary */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={orderLabel(order.orderStatus)} />
            <span className="text-xs px-2 py-0.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] text-[#374151]">
              {order.paymentMethod} · {label(order.paymentStatus)}
            </span>
            {order.checkoutId && (
              <span className="text-[11px] font-mono text-[#6B7280]">{order.checkoutId}</span>
            )}
            <div className="ml-auto flex gap-2">
              <Button size="sm" onClick={load} disabled={loading}>
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button size="sm" onClick={invoice} disabled={busy === "invoice"}>
                <FileText className="w-3.5 h-3.5" />
                {busy === "invoice" ? "Preparing…" : order.invoiceNumber ? "Invoice PDF" : "Issue invoice"}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-[#E5E7EB] p-3">
              <div className="text-xs font-semibold text-[#6B7280] mb-1">Customer</div>
              <div className="font-medium text-[#111111]">{order.customerName}</div>
              <div className="text-[#4B5563]">{order.customerEmail}</div>
              <div className="text-[#4B5563]">{order.customerPhone}</div>
              {order.user ? (
                <div className="text-[11px] text-[#6B7280] mt-1">Registered customer</div>
              ) : (
                <div className="text-[11px] text-[#6B7280] mt-1">Guest checkout</div>
              )}
            </div>
            <div className="rounded-lg border border-[#E5E7EB] p-3">
              <div className="text-xs font-semibold text-[#6B7280] mb-1">Ship to</div>
              {order.shippingAddress ? (
                <div className="text-[#4B5563] whitespace-pre-line">
                  {[
                    order.shippingAddress.line1,
                    `${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}`,
                    order.shippingAddress.country,
                  ].join("\n")}
                </div>
              ) : (
                "—"
              )}
            </div>
          </div>

          {order.affiliate && (
            <div className="rounded-lg border border-[#E5E7EB] p-3 text-sm flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[#6B7280]">Referred by </span>
                <a href={`/admin/influencers/${order.affiliate.influencerId}`} className="font-medium text-[#111111] hover:text-[#ED1F24]">
                  {order.affiliate.influencerName}
                </a>
                <span className="text-xs text-[#6B7280]">
                  {" "}
                  ({order.affiliate.source === "COUPON" ? `coupon ${order.affiliate.couponCode ?? ""}` : `link ${order.affiliate.referralCode}`})
                </span>
              </div>
              <span className="text-xs text-[#4B5563]">
                Commission {money(order.affiliate.amount)} · {order.affiliate.status.charAt(0) + order.affiliate.status.slice(1).toLowerCase()}
              </span>
            </div>
          )}

          {/* Items. On phones: name and "qty × price" on the left, amount on the right. */}
          <div className="rounded-lg border border-[#E5E7EB] overflow-hidden">
            <table className="w-full text-sm max-sm:block max-sm:[&_tbody]:block max-sm:[&_tfoot]:block max-sm:[&_tr]:flex max-sm:[&_tr]:justify-between">
              <thead className="max-sm:hidden bg-[#F8F9FA] text-xs text-[#6B7280]">
                <tr>
                  <th className="text-left px-3 py-2">Item</th>
                  <th className="text-right px-3 py-2">Qty</th>
                  <th className="text-right px-3 py-2">Price</th>
                  <th className="text-right px-3 py-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-t border-[#F3F4F6]">
                    <td className="px-3 py-2">
                      <div className="font-medium text-[#111111]">{item.name}</div>
                      {(item.size || item.color) && (
                        <div className="text-xs text-[#6B7280]">
                          {[item.size, item.color].filter(Boolean).join(" / ")}
                        </div>
                      )}
                      <div className="sm:hidden text-xs text-[#6B7280]">
                        {item.qty} × {money(item.price)}
                      </div>
                    </td>
                    <td className="max-sm:hidden px-3 py-2 text-right">{item.qty}</td>
                    <td className="max-sm:hidden px-3 py-2 text-right">{money(item.price)}</td>
                    <td className="px-3 py-2 text-right">{money((item.price ?? 0) * item.qty)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="text-xs">
                <tr className="border-t border-[#E5E7EB]">
                  <td colSpan={3} className="px-3 py-1.5 text-right text-[#6B7280]">Subtotal</td>
                  <td className="px-3 py-1.5 text-right">{money(order.subtotal)}</td>
                </tr>
                {Number(order.discount) > 0 && (
                  <tr>
                    <td colSpan={3} className="px-3 py-1.5 text-right text-[#6B7280]">
                      Discount{order.couponCode ? ` (${order.couponCode})` : ""}
                    </td>
                    <td className="px-3 py-1.5 text-right">−{money(order.discount)}</td>
                  </tr>
                )}
                <tr>
                  <td colSpan={3} className="px-3 py-1.5 text-right text-[#6B7280]">Shipping</td>
                  <td className="px-3 py-1.5 text-right">
                    {order.shippingFee > 0 ? money(order.shippingFee) : "Free"}
                  </td>
                </tr>
                <tr className="text-sm font-semibold">
                  <td colSpan={3} className="px-3 py-1.5 text-right">Total</td>
                  <td className="px-3 py-1.5 text-right">{money(order.total)}</td>
                </tr>
                {paid || order.refunds.length > 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-1.5 text-right text-[#6B7280]">Still refundable</td>
                    <td className="px-3 py-1.5 text-right">{money(order.refundableAmount)}</td>
                  </tr>
                ) : null}
              </tfoot>
            </table>
          </div>

          {/* Courier booking */}
          <ShipmentPanel
            order={order}
            canUpdate={canUpdate}
            notify={notify}
            onChanged={async () => {
              await load();
              onChanged();
            }}
          />

          {/* Fulfilment */}
          {canUpdate && (
            <form onSubmit={saveFulfilment} className="rounded-lg border border-[#E5E7EB] p-4 space-y-3">
              <div className="text-sm font-semibold text-[#111111]">Fulfilment &amp; payment</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-xs text-[#374151]">
                  Order status
                  <Select
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value)}
                    disabled={cancelled}
                    className="mt-1"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {orderLabel(s)}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="text-xs text-[#374151]">
                  Payment status
                  {REFUND_PAYMENT_STATES.includes(order.paymentStatus) ? (
                    <Input value={label(order.paymentStatus)} disabled className="mt-1" />
                  ) : (
                    <Select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value)}
                      className="mt-1"
                    >
                      {EDITABLE_PAYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </Select>
                  )}
                </label>
                <label className="text-xs text-[#374151]">
                  Tracking stage (1–5)
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="mt-1"
                  />
                </label>
                <label className="text-xs text-[#374151]">
                  Courier
                  <Input value={courier} onChange={(e) => setCourier(e.target.value)} className="mt-1" placeholder="Set automatically when booked above" />
                </label>
                <label className="text-xs text-[#374151]">
                  AWB / tracking number
                  <Input value={awb} onChange={(e) => setAwb(e.target.value)} className="mt-1" />
                </label>
                {orderStatus === "CANCELLED" && !cancelled && (
                  <label className="text-xs text-[#374151]">
                    Cancellation reason
                    <Input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="mt-1"
                      placeholder="Out of stock"
                    />
                  </label>
                )}
              </div>
              {orderStatus === "CANCELLED" && !cancelled && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Cancelling returns every unit to stock{paid ? " and queues a refund of what has not been refunded yet" : ""}. It cannot be undone.
                </p>
              )}
              {REFUND_PAYMENT_STATES.includes(order.paymentStatus) && (
                <p className="text-[11px] text-[#6B7280]">
                  Refunded payment states follow the refunds below and cannot be edited here.
                </p>
              )}
              <div className="flex justify-end">
                <Button type="submit" variant="primary" disabled={busy === "status"}>
                  {busy === "status" ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          )}

          {/* Refunds */}
          <div className="rounded-lg border border-[#E5E7EB] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-[#111111]">Refunds</div>
              {canRefund && paid && order.refundableAmount > 0 && !refundOpen && (
                <Button size="sm" onClick={openRefundForm}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  Issue refund
                </Button>
              )}
            </div>

            {order.refunds.length === 0 && !refundOpen && (
              <p className="text-xs text-[#6B7280]">
                {paid ? "No refunds on this order." : "Refunds are available once the order is paid."}
              </p>
            )}

            {order.refunds.map((r) => (
              <div key={r.id} className="rounded-lg border border-[#F3F4F6] bg-[#FAFAFA] p-3 text-sm space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#111111]">{money(r.amount)}</span>
                  <StatusBadge status={r.status} />
                  {r.method && <span className="text-xs text-[#6B7280]">{label(r.method).toLowerCase()}</span>}
                  {r.gatewayStatus && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded border ${
                        r.gatewayStatus === "failed"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : r.gatewayStatus === "processed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                      title={r.gatewayStatusAt ? `Razorpay update ${when(r.gatewayStatusAt)}` : undefined}
                    >
                      Razorpay: {r.gatewayStatus === "failed" ? "refund failed, pay manually" : r.gatewayStatus}
                    </span>
                  )}
                  <span className="text-xs text-[#6B7280] ml-auto">{when(r.createdAt)}</span>
                </div>
                <div className="text-[#374151]">{r.reason}</div>
                {r.restockItems.length > 0 && (
                  <div className="text-xs text-[#6B7280]">
                    Restock:{" "}
                    {r.restockItems
                      .map((l) => `${l.qty} × ${order.items.find((i) => i.id === l.orderItemId)?.name ?? "item"}`)
                      .join(", ")}
                    {r.status === "PROCESSED" && !r.restocked ? " (not restocked: order was cancelled)" : ""}
                  </div>
                )}
                {(r.reference || r.gatewayRefundId || r.note) && (
                  <div className="text-xs text-[#6B7280]">
                    {[r.gatewayRefundId, r.reference, r.note].filter(Boolean).join(" · ")}
                  </div>
                )}
                {r.status === "PENDING" && canRefund && (
                  processing?.id === r.id ? (
                    <form onSubmit={submitProcess} className="flex flex-wrap items-end gap-2 pt-2">
                      <label className="w-full sm:w-auto text-xs text-[#374151]">
                        Pay out via
                        <Select
                          value={processMethod}
                          onChange={(e) => setProcessMethod(e.target.value as "" | "GATEWAY" | "MANUAL")}
                          className="mt-1 sm:w-52"
                        >
                          <option value="">{paidOnline ? "Payment gateway (default)" : "Manual (default)"}</option>
                          {paidOnline && <option value="GATEWAY">Payment gateway</option>}
                          <option value="MANUAL">Manual (bank / UPI / cash)</option>
                        </Select>
                      </label>
                      <label className="text-xs text-[#374151] w-full sm:w-auto sm:flex-1 sm:min-w-40">
                        Reference (UTR, cheque no.)
                        <Input
                          value={processReference}
                          onChange={(e) => setProcessReference(e.target.value)}
                          className="mt-1"
                        />
                      </label>
                      <Button type="submit" variant="primary" size="sm" disabled={busy === `process:${r.id}`}>
                        {busy === `process:${r.id}` ? "Paying…" : "Confirm payout"}
                      </Button>
                      <Button size="sm" onClick={() => setProcessing(null)}>
                        Back
                      </Button>
                    </form>
                  ) : (
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setProcessing(r);
                          setProcessMethod("");
                          setProcessReference("");
                        }}
                      >
                        Process
                      </Button>
                      <Button size="sm" onClick={() => reject(r)} disabled={busy === `reject:${r.id}`}>
                        Reject
                      </Button>
                    </div>
                  )
                )}
              </div>
            ))}

            {refundOpen && (
              <form onSubmit={submitRefund} className="rounded-lg border border-[#E5E7EB] p-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="text-xs text-[#374151]">
                    Amount (max {money(order.refundableAmount)})
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={order.refundableAmount}
                      required
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="mt-1"
                    />
                  </label>
                  <label className="text-xs text-[#374151] sm:col-span-2">
                    Reason
                    <Input
                      required
                      minLength={3}
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="mt-1"
                      placeholder="Item returned damaged"
                    />
                  </label>
                </div>
                {!cancelled && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#374151]">Return units to stock (optional)</div>
                    {order.items.map((item) => {
                      const left = item.qty - (claimed.get(item.id!) ?? 0);
                      return (
                        <div key={item.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs">
                          <Input
                            type="number"
                            min={0}
                            max={left}
                            disabled={left <= 0}
                            value={restockQty[item.id!] ?? ""}
                            onChange={(e) => setRestockQty((prev) => ({ ...prev, [item.id!]: e.target.value }))}
                            className="w-20 h-8"
                            placeholder="0"
                          />
                          <span className="flex-1 min-w-0 sm:flex-none text-[#374151]">
                            {item.name}
                            {(item.size || item.color) && ` (${[item.size, item.color].filter(Boolean).join(" / ")})`}
                          </span>
                          <span className="w-full sm:w-auto text-[#6B7280]">— {left} of {item.qty} can be returned</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button size="sm" onClick={() => setRefundOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={busy === "refund"}>
                    {busy === "refund" ? "Saving…" : "Create refund"}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Timeline */}
          <div className="rounded-lg border border-[#E5E7EB] p-4">
            <div className="text-sm font-semibold text-[#111111] mb-3">Timeline</div>
            {timeline.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No events recorded.</p>
            ) : (
              <ol className="relative border-l border-[#E5E7EB] ml-1.5 space-y-3">
                {timeline.map((t, i) => (
                  <li key={i} className="pl-4">
                    <span
                      className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ${
                        t.tone === "good" ? "bg-emerald-500" : t.tone === "bad" ? "bg-red-500" : "bg-[#9CA3AF]"
                      }`}
                    />
                    <div className="text-sm text-[#111111]">{t.title}</div>
                    <div className="text-xs text-[#6B7280]">
                      {when(t.at)}
                      {t.detail ? ` · ${t.detail}` : ""}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
