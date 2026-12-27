"use client";

import React, { useEffect, useState } from "react";
import { Field, STORE_LABELS, errorText } from "@/components/admin/affiliate/shared";
import { Button, Dialog, Input, Select } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { createAffiliateCoupon, listInfluencers } from "@/lib/adminAffiliateApi";
import { createAdminCoupon } from "@/lib/marketingApi";
import type { CouponType, Influencer } from "@/types/affiliate";
import type { CategoryStore } from "@/types/category";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/**
 * A coupon for every customer (`forEveryone`), or one credited to an
 * influencer: orders that use it are attributed to them (a coupon beats a
 * referral link).
 */
export function AddCouponDialog({
  open,
  onClose,
  influencer,
  forEveryone = false,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** Fix the influencer (profile page); otherwise the admin picks one. */
  influencer?: Pick<Influencer, "id" | "name" | "referralCode"> | null;
  forEveryone?: boolean;
  onSaved?: () => void;
}) {
  const { notify } = useAffiliateStore();
  const { brandOptions } = useAdminBrand();
  // Admins limited to some storefronts can't make a coupon for all of them.
  const allStores = brandOptions.some((o) => o.value === "all");
  const stores = brandOptions.map((o) => o.value).filter((v): v is CategoryStore => v !== "all");
  const defaultStore = allStores ? "" : stores[0] ?? "";
  const [options, setOptions] = useState<Influencer[]>([]);
  const [influencerId, setInfluencerId] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<CouponType>("PERCENTAGE");
  const [value, setValue] = useState("10");
  const [store, setStore] = useState<"" | CategoryStore>("");
  const [minOrder, setMinOrder] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perCustomer, setPerCustomer] = useState("1");
  const [expiryDate, setExpiryDate] = useState(inDays(90));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setInfluencerId(influencer?.id ?? "");
    setCode(influencer ? `${influencer.referralCode.replace(/^DZ-/, "")}10` : "");
    setType("PERCENTAGE");
    setValue("10");
    setStore(defaultStore);
    setMinOrder("");
    setMaxDiscount("");
    setUsageLimit("");
    setPerCustomer("1");
    setExpiryDate(inDays(90));
    setError(null);
    if (!influencer && !forEveryone) {
      listInfluencers({ status: "ACTIVE", limit: 100 })
        .then((res) => setOptions(res.data))
        .catch(() => setOptions([]));
    }
  }, [open, influencer, forEveryone, defaultStore]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = Number(value);
    if (!forEveryone && !influencerId) return setError("Choose an influencer.");
    if (!/^[A-Za-z0-9-]{3,30}$/.test(code.trim())) return setError("Code: 3–30 letters, digits or dashes.");
    if (!(v > 0) || (type === "PERCENTAGE" && v > 100)) return setError("Enter a valid discount.");
    // Valid through the whole of the chosen day.
    const expires = new Date(`${expiryDate}T23:59:59`);
    if (!(expires.getTime() > Date.now())) return setError("Choose an expiry date that has not passed.");
    setSaving(true);
    try {
      const body = {
        code: code.trim(),
        type,
        value: v,
        store: store || null,
        minOrder: minOrder ? Number(minOrder) : undefined,
        maxDiscount: type === "PERCENTAGE" && maxDiscount ? Number(maxDiscount) : null,
        usageLimit: usageLimit ? Math.round(Number(usageLimit)) : null,
      };
      const coupon = forEveryone
        ? await createAdminCoupon({
            ...body,
            perCustomerLimit: perCustomer ? Math.round(Number(perCustomer)) : null,
            expiryDate: expires.toISOString(),
          })
        : await createAffiliateCoupon({ ...body, influencerId, expiryDate });
      notify(`Coupon ${coupon.code} created${coupon.isActive ? "" : " (inactive until the influencer is active)"}.`);
      onSaved?.();
      onClose();
    } catch (err) {
      setError(errorText(err, "Could not create the coupon."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={forEveryone ? "New coupon" : influencer ? `New coupon for ${influencer.name}` : "New influencer coupon"}
      description={
        forEveryone
          ? "Any customer can use this code at checkout on the storefronts you choose."
          : "Orders using this coupon earn the influencer their commission."
      }
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!influencer && !forEveryone && (
            <Field label="Influencer *">
              <Select value={influencerId} onChange={(e) => setInfluencerId(e.target.value)}>
                <option value="">Choose…</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.referralCode})
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Code *">
            <Input value={code} onChange={(e) => setCode(e.target.value)} className="font-mono uppercase" maxLength={30} />
          </Field>
          <Field label="Discount type">
            <Select value={type} onChange={(e) => setType(e.target.value as CouponType)}>
              <option value="PERCENTAGE">Percentage</option>
              <option value="FIXED">Fixed amount (₹)</option>
            </Select>
          </Field>
          <Field label={type === "PERCENTAGE" ? "Discount %" : "Discount ₹"}>
            <Input type="number" min={0} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <Field label="Storefront">
            <Select value={store} onChange={(e) => setStore(e.target.value as "" | CategoryStore)}>
              {allStores && <option value="">All storefronts</option>}
              {stores.map((s) => (
                <option key={s} value={s}>
                  {STORE_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Expires on">
            <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
          </Field>
          <Field label="Minimum order ₹">
            <Input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          </Field>
          {type === "PERCENTAGE" && (
            <Field label="Max discount ₹">
              <Input type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
            </Field>
          )}
          <Field label="Usage limit" hint="All customers together. Blank = unlimited">
            <Input type="number" min={1} value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} />
          </Field>
          {forEveryone && (
            <Field label="Uses per customer" hint="Blank = unlimited">
              <Input type="number" min={1} value={perCustomer} onChange={(e) => setPerCustomer(e.target.value)} />
            </Field>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Creating…" : "Create coupon"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
