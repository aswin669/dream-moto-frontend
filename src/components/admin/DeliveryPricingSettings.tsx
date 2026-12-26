"use client";

import React, { useEffect, useState } from "react";
import { Button, Input, Select } from "@/components/admin/ui/primitives";
import {
  deliveryPriceMode,
  getCourierPrice,
  type CourierPricePreview,
  type DeliveryPriceMode,
  type StoreSettings,
} from "@/lib/settingsApi";
import type { CategoryStore } from "@/types/category";

const MODES: Array<{ value: DeliveryPriceMode; label: string; help: string }> = [
  {
    value: "manual",
    label: "Manual price",
    help: "Every order pays the delivery price you set here.",
  },
  {
    value: "courier",
    label: "Shiprocket price",
    help: "Each order pays Shiprocket's price for its weight and pincode.",
  },
];

/** Delivery pricing for one storefront: manual or Shiprocket, plus a Shiprocket price check. */
export function DeliveryPricingSettings({
  store,
  settings,
  onChange,
}: {
  store: CategoryStore;
  settings: StoreSettings;
  onChange: (next: StoreSettings) => void;
}) {
  const mode = deliveryPriceMode(settings);

  const [pincode, setPincode] = useState("");
  const [weight, setWeight] = useState("");
  const [payment, setPayment] = useState<"ONLINE" | "COD">("ONLINE");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<CourierPricePreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A price shown must match the inputs next to it.
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [store, pincode, weight, payment]);

  const setMode = (priceMode: DeliveryPriceMode) =>
    onChange({
      ...settings,
      shippingConfig: { ...settings.shippingConfig, priceMode },
    });

  const setFee = (value: string) =>
    onChange({
      ...settings,
      standardShippingFee: Math.max(0, Math.round(Number(value) || 0)),
      // Keep the chosen mode: without one, a fee of 0 would mean Shiprocket.
      shippingConfig: { ...settings.shippingConfig, priceMode: mode },
    });

  const check = async () => {
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      setError("Enter a valid 6-digit pincode.");
      return;
    }
    const grams = weight.trim() ? Math.round(Number(weight)) : undefined;
    if (grams !== undefined && !(grams >= 1 && grams <= 100000)) {
      setError("Weight must be between 1 and 100000 grams.");
      return;
    }
    setChecking(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await getCourierPrice(store, {
          pincode: pincode.trim(),
          paymentMethod: payment,
          weightGrams: grams,
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get the Shiprocket price.");
    } finally {
      setChecking(false);
    }
  };

  // Enter inside the price check must not save the whole settings form.
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!checking) check();
  };

  return (
    <fieldset className="rounded-lg border border-[#E5E7EB] p-4 space-y-4">
      <legend className="px-1 text-xs font-semibold text-[#111827]">Delivery price</legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {MODES.map((m) => (
          <label
            key={m.value}
            className={`flex items-start gap-2 rounded-lg border p-3 cursor-pointer ${
              mode === m.value ? "border-[#ED1F24] bg-[#FEF2F2]" : "border-[#E5E7EB] bg-white"
            }`}
          >
            <input
              type="radio"
              name="deliveryPriceMode"
              value={m.value}
              checked={mode === m.value}
              onChange={() => setMode(m.value)}
              className="mt-0.5"
            />
            <span>
              <span className="block text-xs font-semibold text-[#111827]">{m.label}</span>
              <span className="block text-[11px] text-[#6B7280]">{m.help}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="max-w-xs">
        <label htmlFor="manualDeliveryPrice" className="block text-xs font-medium text-[#374151] mb-1">
          {mode === "manual" ? "Delivery price (₹)" : "Backup price (₹)"}
        </label>
        <Input
          id="manualDeliveryPrice"
          type="number"
          min={0}
          step={1}
          placeholder="0"
          value={settings.standardShippingFee || ""}
          onChange={(e) => setFee(e.target.value)}
        />
        <p className="mt-1 text-[11px] text-[#6B7280]">
          {mode === "manual"
            ? "0 = free delivery on every order."
            : "Charged only when Shiprocket gives no price. 0 = use the standard backup (₹99, or ₹199 for Decore)."}
        </p>
      </div>

      <div className="border-t border-[#E5E7EB] pt-3">
        <p className="text-xs font-semibold text-[#111827]">Check the Shiprocket price</p>
        <p className="text-[11px] text-[#6B7280] mb-2">
          Shows Shiprocket&apos;s current price. It changes nothing in your store.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="ratePincode" className="block text-xs font-medium text-[#374151] mb-1">
              Delivery pincode
            </label>
            <Input
              id="ratePincode"
              inputMode="numeric"
              maxLength={6}
              placeholder="560001"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
              onKeyDown={onEnter}
            />
          </div>
          <div>
            <label htmlFor="rateWeight" className="block text-xs font-medium text-[#374151] mb-1">
              Weight (g)
            </label>
            <Input
              id="rateWeight"
              inputMode="numeric"
              placeholder="Default package"
              value={weight}
              onChange={(e) => setWeight(e.target.value.replace(/\D/g, ""))}
              onKeyDown={onEnter}
            />
          </div>
          <div>
            <label htmlFor="ratePayment" className="block text-xs font-medium text-[#374151] mb-1">
              Payment
            </label>
            <Select
              id="ratePayment"
              value={payment}
              onChange={(e) => setPayment(e.target.value as "ONLINE" | "COD")}
            >
              <option value="ONLINE">Online</option>
              <option value="COD">Cash on delivery</option>
            </Select>
          </div>
          <Button type="button" variant="outline" onClick={check} disabled={checking}>
            {checking ? "Checking..." : "Check price"}
          </Button>
        </div>
        <div role="status" className="mt-2 text-xs">
          {error && <p className="text-red-700">{error}</p>}
          {result &&
            (!result.enabled ? (
              <p className="text-amber-700">Shiprocket isn&apos;t connected on the backend.</p>
            ) : !result.price ? (
              <p className="text-amber-700">
                Shiprocket gave no price for this pincode. It may not deliver there, or it may be
                unavailable right now.
              </p>
            ) : (
              <p className="text-[#111827]">
                <strong className="text-base">₹{result.price.rate}</strong>
                {result.price.courierName && ` · ${result.price.courierName}`}
                {result.price.etaDays != null &&
                  ` · about ${result.price.etaDays} day${result.price.etaDays === 1 ? "" : "s"}`}
                {` · ${result.weightGrams} g parcel`}
              </p>
            ))}
        </div>
      </div>
    </fieldset>
  );
}
