"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { CategoryStore } from "@/types/category";

export type BrandFilterValue = "all" | CategoryStore;

interface AdminBrandContextValue {
  selectedBrand: BrandFilterValue;
  setSelectedBrand: (brand: BrandFilterValue) => void;
  storeQuery: CategoryStore | undefined;
}

const AdminBrandContext = createContext<AdminBrandContextValue | null>(null);

export function AdminBrandProvider({ children }: { children: React.ReactNode }) {
  const [selectedBrand, setSelectedBrand] = useState<BrandFilterValue>("all");

  const value = useMemo<AdminBrandContextValue>(
    () => ({
      selectedBrand,
      setSelectedBrand,
      storeQuery: selectedBrand === "all" ? undefined : selectedBrand,
    }),
    [selectedBrand]
  );

  return (
    <AdminBrandContext.Provider value={value}>
      {children}
    </AdminBrandContext.Provider>
  );
}

export function useAdminBrand(): AdminBrandContextValue {
  const ctx = useContext(AdminBrandContext);
  if (!ctx) {
    return {
      selectedBrand: "all",
      setSelectedBrand: () => {},
      storeQuery: undefined,
    };
  }
  return ctx;
}
