"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { DateRangeValue } from "@/types/affiliate";

/**
 * Admin-wide UI state: toasts, the header's date range and global search.
 * (The name predates the affiliate API; influencer data now comes from
 * `@/lib/adminAffiliateApi`.)
 */

interface ToastMessage {
  id: number;
  type: "success" | "error";
  text: string;
}

interface AffiliateStoreContextValue {
  dateRange: DateRangeValue;
  setDateRange: (range: DateRangeValue) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toast: ToastMessage | null;
  notify: (text: string, type?: "success" | "error") => void;
}

const AffiliateStoreContext = createContext<AffiliateStoreContextValue | null>(null);

export function AffiliateStoreProvider({ children }: { children: React.ReactNode }) {
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: "30d" });
  const [globalSearch, setGlobalSearch] = useState("");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, type: "success" | "error" = "success") => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  return (
    <AffiliateStoreContext.Provider
      value={{ dateRange, setDateRange, globalSearch, setGlobalSearch, toast, notify }}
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
