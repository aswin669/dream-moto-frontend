"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  INITIAL_COMMISSIONS,
  INITIAL_COUPONS,
  INITIAL_INFLUENCERS,
  INITIAL_PAYOUTS,
  INITIAL_REFERRALS,
} from "@/data/affiliateMockData";
import type {
  AffiliateCoupon,
  Commission,
  CommissionStatus,
  DateRangeValue,
  Influencer,
  InfluencerStatus,
  PaymentMethod,
  Payout,
  ReferralVisit,
} from "@/types/affiliate";

const STORAGE_KEY = "dzone_affiliate_admin_v1";

interface ToastMessage {
  id: number;
  type: "success" | "error";
  text: string;
}

interface AffiliateStoreContextValue {
  hydrated: boolean;
  influencers: Influencer[];
  referrals: ReferralVisit[];
  coupons: AffiliateCoupon[];
  commissions: Commission[];
  payouts: Payout[];
  dateRange: DateRangeValue;
  setDateRange: (range: DateRangeValue) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toast: ToastMessage | null;
  notify: (text: string, type?: "success" | "error") => void;
  addInfluencer: (
    data: Omit<Influencer, "id" | "joinedDate" | "referralClicks" | "ordersCount" | "revenueGenerated" | "monthlyPerformance" | "avatar">
  ) => Influencer;
  updateInfluencer: (id: string, patch: Partial<Influencer>) => void;
  setInfluencerStatus: (id: string, status: InfluencerStatus) => void;
  addCoupon: (data: Omit<AffiliateCoupon, "id" | "usageCount">) => AffiliateCoupon;
  toggleCouponStatus: (id: string) => void;
  updateCommissionStatus: (id: string, status: CommissionStatus, reversalReason?: string) => void;
  createPayout: (params: {
    influencerId: string;
    commissionIds: string[];
    paymentMethod: PaymentMethod;
    paymentReference: string;
    notes?: string;
    markCompleted?: boolean;
  }) => Payout;
  completePayout: (id: string, paymentReference?: string) => void;
}

const AffiliateStoreContext = createContext<AffiliateStoreContextValue | null>(null);

export function AffiliateStoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [influencers, setInfluencers] = useState<Influencer[]>(INITIAL_INFLUENCERS);
  const [referrals] = useState<ReferralVisit[]>(INITIAL_REFERRALS);
  const [coupons, setCoupons] = useState<AffiliateCoupon[]>(INITIAL_COUPONS);
  const [commissions, setCommissions] = useState<Commission[]>(INITIAL_COMMISSIONS);
  const [payouts, setPayouts] = useState<Payout[]>(INITIAL_PAYOUTS);
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: "30d" });
  const [globalSearch, setGlobalSearch] = useState("");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.influencers)) setInfluencers(parsed.influencers);
        if (Array.isArray(parsed.coupons)) setCoupons(parsed.coupons);
        if (Array.isArray(parsed.commissions)) setCommissions(parsed.commissions);
        if (Array.isArray(parsed.payouts)) setPayouts(parsed.payouts);
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ influencers, coupons, commissions, payouts })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [hydrated, influencers, coupons, commissions, payouts]);

  const notify = (text: string, type: "success" | "error" = "success") => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  };

  const addInfluencer: AffiliateStoreContextValue["addInfluencer"] = (data) => {
    const newInf: Influencer = {
      ...data,
      id: `inf-${Date.now().toString(36)}`,
      joinedDate: new Date().toISOString().slice(0, 10),
      avatar:
        "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=180&q=80",
      referralClicks: 0,
      ordersCount: 0,
      revenueGenerated: 0,
      monthlyPerformance: [
        { month: "Jul", clicks: 0, conversions: 0, revenue: 0 },
        { month: "Aug", clicks: 0, conversions: 0, revenue: 0 },
        { month: "Sep", clicks: 0, conversions: 0, revenue: 0 },
        { month: "Oct", clicks: 0, conversions: 0, revenue: 0 },
        { month: "Nov", clicks: 0, conversions: 0, revenue: 0 },
        { month: "Dec", clicks: 0, conversions: 0, revenue: 0 },
      ],
    };
    setInfluencers((prev) => [newInf, ...prev]);
    notify(`Influencer "${newInf.name}" added.`);
    return newInf;
  };

  const updateInfluencer = (id: string, patch: Partial<Influencer>) => {
    setInfluencers((prev) => prev.map((inf) => (inf.id === id ? { ...inf, ...patch } : inf)));
    notify("Influencer profile updated.");
  };

  const setInfluencerStatus = (id: string, status: InfluencerStatus) => {
    setInfluencers((prev) => prev.map((inf) => (inf.id === id ? { ...inf, status } : inf)));
    notify(`Influencer status changed to ${status}.`);
  };

  const addCoupon: AffiliateStoreContextValue["addCoupon"] = (data) => {
    const coupon: AffiliateCoupon = {
      ...data,
      id: `cpn-${Date.now().toString(36)}`,
      usageCount: 0,
    };
    setCoupons((prev) => [coupon, ...prev]);
    notify(`Coupon "${coupon.code}" created.`);
    return coupon;
  };

  const toggleCouponStatus = (id: string) => {
    setCoupons((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextStatus = c.status === "Active" ? "Inactive" : "Active";
        notify(`Coupon ${c.code} marked as ${nextStatus}.`);
        return { ...c, status: nextStatus };
      })
    );
  };

  const updateCommissionStatus = (
    id: string,
    status: CommissionStatus,
    reversalReason?: string
  ) => {
    setCommissions((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              reversalReason: status === "Reversed" ? reversalReason : c.reversalReason,
            }
          : c
      )
    );
    notify(`Commission ${id} marked as ${status}.`);
  };

  const createPayout: AffiliateStoreContextValue["createPayout"] = ({
    influencerId,
    commissionIds,
    paymentMethod,
    paymentReference,
    notes,
    markCompleted = true,
  }) => {
    const selected = commissions.filter(
      (c) => commissionIds.includes(c.id) && c.status === "Approved"
    );
    const totalAmount = selected.reduce((sum, c) => sum + c.commissionAmount, 0);
    const payoutId = `pay-${Date.now().toString(36)}`;
    const reference = `PAY-2026-${Math.floor(1200 + Math.random() * 8700)}`;
    const newPayout: Payout = {
      id: payoutId,
      reference,
      influencerId,
      commissionIds,
      totalAmount,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      payoutDate: new Date().toISOString().slice(0, 10),
      status: markCompleted ? "Completed" : "Pending",
      notes,
    };

    setPayouts((prev) => [newPayout, ...prev]);
    if (markCompleted) {
      setCommissions((prev) =>
        prev.map((c) =>
          commissionIds.includes(c.id) ? { ...c, status: "Paid", payoutId: reference } : c
        )
      );
    }
    notify(`Payout ${reference} recorded (${markCompleted ? "Completed" : "Pending"}).`);
    return newPayout;
  };

  const completePayout = (id: string, paymentReference?: string) => {
    let target: Payout | undefined;
    setPayouts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        target = {
          ...p,
          status: "Completed",
          paymentReference: paymentReference?.trim() || p.paymentReference,
        };
        return target;
      })
    );
    if (target && target.commissionIds.length) {
      const ref = target.reference;
      const cIds = target.commissionIds;
      setCommissions((prev) =>
        prev.map((c) => (cIds.includes(c.id) ? { ...c, status: "Paid", payoutId: ref } : c))
      );
    }
    notify("Payout marked as Completed.");
  };

  return (
    <AffiliateStoreContext.Provider
      value={{
        hydrated,
        influencers,
        referrals,
        coupons,
        commissions,
        payouts,
        dateRange,
        setDateRange,
        globalSearch,
        setGlobalSearch,
        toast,
        notify,
        addInfluencer,
        updateInfluencer,
        setInfluencerStatus,
        addCoupon,
        toggleCouponStatus,
        updateCommissionStatus,
        createPayout,
        completePayout,
      }}
    >
      {children}
    </AffiliateStoreContext.Provider>
  );
}

export function useAffiliateStore() {
  const ctx = useContext(AffiliateStoreContext);
  if (!ctx) throw new Error("useAffiliateStore must be used inside AffiliateStoreProvider");
  return ctx;
}
