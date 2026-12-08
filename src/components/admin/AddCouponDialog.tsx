"use client";

import React, { useEffect, useState } from "react";
import { Button, Dialog, Input, Select } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import type { CouponStatus, DiscountType } from "@/types/affiliate";

export function AddCouponDialog({
  open,
  onClose,
  defaultInfluencerId,
}: {
  open: boolean;
  onClose: () => void;
  defaultInfluencerId?: string;
}) {
  const { influencers, addCoupon } = useAffiliateStore();

  const [influencerId, setInfluencerId] = useState("");
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("Percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxUsage, setMaxUsage] = useState("300");
  const [startDate, setStartDate] = useState("2026-12-08");
  const [expiryDate, setExpiryDate] = useState("2027-01-31");
  const [status, setStatus] = useState<CouponStatus>("Active");

  useEffect(() => {
    if (!open) return;
    setInfluencerId(defaultInfluencerId || influencers[0]?.id || "");
    setCode("");
    setDiscountType("Percentage");
    setDiscountValue("10");
    setMaxUsage("300");
    setStartDate("2026-12-08");
    setExpiryDate("2027-01-31");
    setStatus("Active");
  }, [open, defaultInfluencerId, influencers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addCoupon({
      influencerId,
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Math.max(1, Number(discountValue) || 10),
      maxUsage: Math.max(1, Number(maxUsage) || 100),
      startDate,
      expiryDate,
      status,
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Affiliate Coupon"
      description="Assign a trackable promo code to an influencer."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Select Influencer *
          </label>
          <Select
            required
            value={influencerId}
            onChange={(e) => setInfluencerId(e.target.value)}
          >
            {influencers.map((inf) => (
              <option key={inf.id} value={inf.id}>
                {inf.name} ({inf.referralCode})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Coupon Code *
            </label>
            <Input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. AARAV15"
              className="font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Maximum Usage *
            </label>
            <Input
              type="number"
              min={1}
              required
              value={maxUsage}
              onChange={(e) => setMaxUsage(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Discount Type *
            </label>
            <Select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as DiscountType)}
            >
              <option value="Percentage">Percentage (%)</option>
              <option value="Fixed">Fixed Amount (₹)</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Discount Value ({discountType === "Percentage" ? "%" : "₹"}) *
            </label>
            <Input
              type="number"
              min={1}
              required
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Start Date *
            </label>
            <Input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Expiry Date *
            </label>
            <Input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Status *
          </label>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as CouponStatus)}
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </Select>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Create Coupon
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
