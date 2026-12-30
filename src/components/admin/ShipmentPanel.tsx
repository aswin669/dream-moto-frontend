"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, FileText, RefreshCw, Truck } from "lucide-react";
import { Button, ConfirmDialog, Input } from "@/components/admin/ui/primitives";
import {
  assignShipmentCourier,
  cancelOrderShipment,
  createOrderShipment,
  getOrderShipment,
  getShipmentDocument,
  listShipmentCouriers,
  refreshOrderShipment,
} from "@/lib/adminOrdersApi";
import type { AdminOrderDetail, CourierOption, ShipmentStatus, ShipmentView } from "@/types/order";

const BEFORE_PICKUP: ShipmentStatus[] = ["CREATED", "AWB_ASSIGNED", "PICKUP_SCHEDULED"];

const STATUS_TONE: Record<ShipmentStatus, string> = {
  CREATED: "bg-gray-100 text-gray-700 border-gray-200",
  AWB_ASSIGNED: "bg-blue-50 text-blue-700 border-blue-200",
  PICKUP_SCHEDULED: "bg-blue-50 text-blue-700 border-blue-200",
  PICKED_UP: "bg-indigo-50 text-indigo-700 border-indigo-200",
  IN_TRANSIT: "bg-indigo-50 text-indigo-700 border-indigo-200",
  OUT_FOR_DELIVERY: "bg-amber-50 text-amber-700 border-amber-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UNDELIVERED: "bg-orange-50 text-orange-700 border-orange-200",
  RTO_INITIATED: "bg-red-50 text-red-700 border-red-200",
  RTO_DELIVERED: "bg-red-50 text-red-700 border-red-200",
  CANCELLED: "bg-gray-100 text-gray-500 border-gray-200",
  LOST: "bg-red-50 text-red-700 border-red-200",
};

const STATUS_TEXT: Record<ShipmentStatus, string> = {
  CREATED: "Booked, no courier yet",
  AWB_ASSIGNED: "Courier assigned, pickup not scheduled",
  PICKUP_SCHEDULED: "Waiting for pickup",
  PICKED_UP: "Picked up",
  IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  UNDELIVERED: "Delivery attempt failed",
  RTO_INITIATED: "Returning to you (RTO)",
  RTO_DELIVERED: "Returned to you",
  CANCELLED: "Cancelled",
  LOST: "Lost or damaged",
};

const when = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const packageFields = (v: ShipmentView) => ({
  weightGrams: String(v.suggestedPackage.weightGrams),
  lengthCm: String(v.suggestedPackage.lengthCm),
  widthCm: String(v.suggestedPackage.widthCm),
  heightCm: String(v.suggestedPackage.heightCm),
});

const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Courier booking through Shiprocket: package, courier choice, pickup,
 * label/manifest/invoice, tracking events and cancellation before pickup.
 */
export function ShipmentPanel({
  order,
  canUpdate,
  notify,
  onChanged,
}: {
  order: AdminOrderDetail;
  canUpdate: boolean;
  notify: (message: string, kind?: "success" | "error") => void;
  /** Called after the order itself changed (status, courier, AWB). */
  onChanged: () => Promise<void> | void;
}) {
  const [view, setView] = useState<ShipmentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [couriers, setCouriers] = useState<CourierOption[] | null>(null);
  const [courierId, setCourierId] = useState<number | null>(null);
  const [pkg, setPkg] = useState({ weightGrams: "", lengthCm: "", widthCm: "", heightCm: "" });
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);

  const pickCouriers = useCallback((list: CourierOption[]) => {
    setCouriers(list);
    setCourierId(list.find((c) => c.recommended)?.courierId ?? list[0]?.courierId ?? null);
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const v = await getOrderShipment(order.id);
      setView(v);
      setPkg(packageFields(v));
      if (v.enabled && v.shipment?.status === "CREATED") {
        listShipmentCouriers(order.id).then(pickCouriers).catch(() => setCouriers([]));
      } else {
        setCouriers(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the shipment.");
    }
  }, [order.id, pickCouriers]);

  useEffect(() => {
    setView(null);
    setCouriers(null);
    setShowAllEvents(false);
    load();
  }, [load]);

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

  if (error) {
    return (
      <div className="rounded-lg border border-[#E5E7EB] p-4 text-sm flex items-center justify-between gap-2">
        <span className="text-red-700">{error}</span>
        <Button size="sm" onClick={load}>
          Retry
        </Button>
      </div>
    );
  }
  if (!view) {
    return <div className="rounded-lg border border-[#E5E7EB] p-4 text-xs text-[#6B7280]">Loading shipment…</div>;
  }

  const s = view.shipment;
  const cancelledOrder = order.orderStatus === "CANCELLED";
  const deliveredOrder = order.orderStatus === "DELIVERED";
  const unpaidOnline = order.paymentMethod === "ONLINE" && order.paymentStatus !== "PAID";
  const pastShipments = view.history.filter((h) => h.status === "CANCELLED");

  const create = () =>
    run("create", async () => {
      const values = [pkg.weightGrams, pkg.lengthCm, pkg.widthCm, pkg.heightCm].map(Number);
      if (values.some((n) => !Number.isFinite(n) || n <= 0)) {
        throw new Error("Enter the package weight and all three box sides.");
      }
      const res = await createOrderShipment(order.id, {
        weightGrams: Math.round(values[0]),
        lengthCm: values[1],
        widthCm: values[2],
        heightCm: values[3],
      });
      setView(res.view);
      pickCouriers(res.couriers);
      notify(
        res.couriers.length
          ? "Booked with Shiprocket. Pick a courier."
          : "Booked with Shiprocket, but no courier serves this pincode for this payment mode."
      );
    });

  const assign = () =>
    run("assign", async () => {
      const res = await assignShipmentCourier(order.id, s?.status === "CREATED" ? courierId : null);
      setView(res);
      setCouriers(null);
      if (res.warnings.length) notify(res.warnings.join(" "), "error");
      else notify(`Courier booked: ${res.shipment?.courierName ?? ""} (AWB ${res.shipment?.awb ?? "—"}).`);
      await onChanged();
    });

  const cancel = () =>
    run("cancel", async () => {
      const res = await cancelOrderShipment(order.id);
      setView(res);
      setPkg(packageFields(res));
      setCouriers(null);
      setConfirmCancel(false);
      notify("Shiprocket booking cancelled. The order is unchanged and can be booked again.");
      await onChanged();
    });

  const refresh = () =>
    run("refresh", async () => {
      const res = await refreshOrderShipment(order.id);
      setView(res);
      notify("Tracking updated.");
      await onChanged();
    });

  const openDocument = (kind: "label" | "manifest" | "invoice") => {
    // Open the tab now: browsers block pop-ups opened after an await.
    const tab = window.open("", "_blank");
    run(`doc:${kind}`, async () => {
      try {
        const url = await getShipmentDocument(order.id, kind);
        if (tab) tab.location.href = url;
        else window.location.assign(url);
        load();
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  };

  const events = s ? [...s.events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)) : [];

  return (
    <div className="rounded-lg border border-[#E5E7EB] p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Truck className="w-4 h-4 text-[#6B7280]" />
        <div className="text-sm font-semibold text-[#111111]">Shipment</div>
        {s && (
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_TONE[s.status]}`}>
            {STATUS_TEXT[s.status]}
          </span>
        )}
        {s?.awb && (
          <Button size="sm" className="ml-auto" onClick={refresh} disabled={busy === "refresh"}>
            <RefreshCw className={`w-3.5 h-3.5 ${busy === "refresh" ? "animate-spin" : ""}`} />
            Refresh tracking
          </Button>
        )}
      </div>

      {!view.enabled && (
        <p className="text-xs text-[#6B7280]">
          Shiprocket is not connected on the server, so couriers can&apos;t be booked from here. Enter the courier and AWB by hand
          under Fulfilment below.
        </p>
      )}

      {/* Booked parcel */}
      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <div className="text-[#6B7280]">Courier</div>
            <div className="font-medium text-[#111111]">{s.courierName || "Not chosen yet"}</div>
          </div>
          <div>
            <div className="text-[#6B7280]">AWB</div>
            <div className="font-mono text-[#111111]">
              {s.awb ? (
                s.trackingUrl ? (
                  <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#ED1F24] inline-flex items-center gap-1">
                    {s.awb}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  s.awb
                )
              ) : (
                "—"
              )}
            </div>
          </div>
          <div>
            <div className="text-[#6B7280]">Package</div>
            <div className="text-[#111111]">
              {s.weightGrams} g · {s.lengthCm}×{s.widthCm}×{s.heightCm} cm
            </div>
          </div>
          <div>
            <div className="text-[#6B7280]">{s.paymentMode === "COD" ? "Collect on delivery" : "Prepaid"}</div>
            <div className="text-[#111111]">
              {s.paymentMode === "COD" ? rupees(s.codAmount) : "—"}
              {s.freightCharge != null && <span className="text-[#6B7280]"> · freight {rupees(s.freightCharge)}</span>}
            </div>
          </div>
          {(s.pickupScheduledAt || s.estimatedDelivery || s.deliveredAt) && (
            <div className="col-span-2 sm:col-span-4 text-[#4B5563]">
              {[
                s.pickupScheduledAt && !s.pickedUpAt ? `Pickup ${when(s.pickupScheduledAt)}` : null,
                s.pickedUpAt ? `Picked up ${when(s.pickedUpAt)}` : null,
                s.estimatedDelivery && !s.deliveredAt ? `Expected ${when(s.estimatedDelivery)}` : null,
                s.deliveredAt ? `Delivered ${when(s.deliveredAt)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
        </div>
      )}

      {s && ["RTO_INITIATED", "RTO_DELIVERED", "LOST", "UNDELIVERED"].includes(s.status) && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {s.status === "RTO_INITIATED"
            ? "The courier is bringing this parcel back. When it arrives, check the goods, then cancel the order to restock it (and refund if paid)."
            : s.status === "RTO_DELIVERED"
              ? "The parcel is back. Check the goods, then cancel the order below to restock it (and refund if paid)."
              : s.status === "LOST"
                ? "The courier reported this parcel lost or damaged. Raise a claim in Shiprocket."
                : "A delivery attempt failed. Check the reason in Shiprocket (NDR) and ask for a re-attempt or return."}
        </p>
      )}

      {/* Actions */}
      {view.enabled && canUpdate && (
        <>
          {!s && (
            <div className="space-y-2">
              {cancelledOrder || deliveredOrder ? (
                <p className="text-xs text-[#6B7280]">
                  {cancelledOrder ? "This order is cancelled." : "This order is delivered."}
                </p>
              ) : unpaidOnline ? (
                <p className="text-xs text-[#6B7280]">Book the courier once the online payment has arrived.</p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                    {(
                      [
                        ["weightGrams", "Weight (g)"],
                        ["lengthCm", "Length (cm)"],
                        ["widthCm", "Width (cm)"],
                        ["heightCm", "Height (cm)"],
                      ] as const
                    ).map(([key, text]) => (
                      <label key={key} className="text-xs text-[#374151]">
                        {text}
                        <Input
                          type="number"
                          min={key === "weightGrams" ? 1 : 0.1}
                          step={key === "weightGrams" ? 1 : 0.1}
                          value={pkg[key]}
                          onChange={(e) => setPkg({ ...pkg, [key]: e.target.value })}
                          className="mt-1 h-8"
                        />
                      </label>
                    ))}
                    <Button variant="primary" size="sm" onClick={create} disabled={busy === "create"}>
                      {busy === "create" ? "Booking…" : "Create shipment"}
                    </Button>
                  </div>
                  {view.missingWeights.length > 0 && (
                    <p className="text-[11px] text-amber-700">
                      No packed weight for {view.missingWeights.join(", ")}; the default was used. Check the weight before booking.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {s?.status === "CREATED" && (
            <div className="space-y-2">
              {couriers === null ? (
                <p className="text-xs text-[#6B7280]">Loading couriers…</p>
              ) : couriers.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  No courier serves this pincode{order.paymentMethod === "COD" ? " with cash on delivery" : ""}. Cancel the booking,
                  or let Shiprocket choose.
                </p>
              ) : (
                <div className="rounded-lg border border-[#F3F4F6] divide-y divide-[#F3F4F6] max-h-56 overflow-y-auto">
                  {couriers.map((c) => (
                    <label key={c.courierId} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs cursor-pointer hover:bg-[#FAFAFA]">
                      <input
                        type="radio"
                        name="courier"
                        checked={courierId === c.courierId}
                        onChange={() => setCourierId(c.courierId)}
                      />
                      <span className="font-medium text-[#111111] flex-1 basis-[calc(100%-2rem)] sm:basis-0">
                        {c.name}
                        {c.recommended && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Recommended
                          </span>
                        )}
                      </span>
                      <span className="text-[#4B5563] pl-[25px] sm:pl-0">{rupees(c.rate)}</span>
                      <span className="text-[#6B7280] sm:w-20 text-right">
                        {c.etaDays != null ? `${c.etaDays} day${c.etaDays === 1 ? "" : "s"}` : "—"}
                      </span>
                      {c.rating != null && <span className="text-[#6B7280] w-10 text-right">★ {c.rating.toFixed(1)}</span>}
                    </label>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={assign} disabled={busy === "assign"}>
                  {busy === "assign" ? "Booking courier…" : courierId ? "Book courier" : "Let Shiprocket choose"}
                </Button>
              </div>
            </div>
          )}

          {s?.status === "AWB_ASSIGNED" && (
            <Button size="sm" variant="primary" onClick={assign} disabled={busy === "assign"}>
              {busy === "assign" ? "Scheduling…" : "Schedule pickup"}
            </Button>
          )}

          {s && (
            <div className="flex flex-wrap gap-2">
              {s.awb && (
                <>
                  <Button size="sm" onClick={() => openDocument("label")} disabled={busy === "doc:label"}>
                    <FileText className="w-3.5 h-3.5" />
                    Label
                  </Button>
                  <Button size="sm" onClick={() => openDocument("manifest")} disabled={busy === "doc:manifest"}>
                    <FileText className="w-3.5 h-3.5" />
                    Manifest
                  </Button>
                </>
              )}
              <Button size="sm" onClick={() => openDocument("invoice")} disabled={busy === "doc:invoice"}>
                <FileText className="w-3.5 h-3.5" />
                Shiprocket invoice
              </Button>
              {BEFORE_PICKUP.includes(s.status) && (
                <Button size="sm" variant="danger" onClick={() => setConfirmCancel(true)} disabled={busy === "cancel"}>
                  Cancel booking
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {/* Tracking events */}
      {events.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-[#6B7280] mb-1.5">Courier updates</div>
          <ol className="space-y-1.5">
            {(showAllEvents ? events : events.slice(0, 5)).map((e) => (
              <li key={e.id} className="text-xs flex gap-3">
                <span className="text-[#6B7280] w-28 shrink-0">{when(e.occurredAt)}</span>
                <span className="text-[#111111]">
                  {e.description || e.rawStatus}
                  {e.location && <span className="text-[#6B7280]"> · {e.location}</span>}
                </span>
              </li>
            ))}
          </ol>
          {events.length > 5 && (
            <button type="button" className="text-[11px] text-[#ED1F24] mt-1" onClick={() => setShowAllEvents(!showAllEvents)}>
              {showAllEvents ? "Show fewer" : `Show all ${events.length}`}
            </button>
          )}
        </div>
      )}

      {pastShipments.length > 0 && (
        <p className="text-[11px] text-[#6B7280]">
          Earlier bookings cancelled:{" "}
          {pastShipments.map((h) => h.awb || h.providerOrderId || "booking").join(", ")}
        </p>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={cancel}
        title="Cancel the courier booking?"
        description="Shiprocket cancels the pickup. The order stays as it is and can be booked again."
        confirmLabel={busy === "cancel" ? "Cancelling…" : "Cancel booking"}
        confirmVariant="danger"
        confirmDisabled={busy === "cancel"}
      />
    </div>
  );
}
