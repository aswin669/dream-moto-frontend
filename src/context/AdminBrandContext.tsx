"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ADMIN_SESSION_EVENT, getAdminToken } from "@/lib/adminAuth";
import { getAdminMe, type AdminProfile } from "@/lib/adminRbacApi";
import { STOREFRONT_OPTIONS, type CategoryStore } from "@/types/category";

export type BrandFilterValue = "all" | CategoryStore;

interface AdminBrandContextValue {
  selectedBrand: BrandFilterValue;
  setSelectedBrand: (brand: BrandFilterValue) => void;
  /** The storefront to send as `?store=`; undefined for all brands. */
  storeQuery: CategoryStore | undefined;
  /** Choices for the brand switcher, limited to the admin's storefronts. */
  brandOptions: Array<{ value: BrandFilterValue; label: string }>;
  /** Signed-in admin, or null while loading / signed out. */
  admin: AdminProfile | null;
  /**
   * Whether the admin's role grants a catalog permission (e.g.
   * "catalog.write"). True until the profile has loaded, so navigation does
   * not flicker; the server enforces permissions regardless.
   */
  can: (permission: string) => boolean;
}

const BRAND_STORAGE_KEY = "dzone_admin_brand";
const ALL_OPTION = { value: "all" as const, label: "All Brands" };

const AdminBrandContext = createContext<AdminBrandContextValue | null>(null);

function isBrand(value: unknown): value is BrandFilterValue {
  return (
    value === "all" || STOREFRONT_OPTIONS.some((o) => o.value === value)
  );
}

/** The brand to start with: `?store=` first, then the last choice. */
function initialBrand(): BrandFilterValue {
  if (typeof window === "undefined") return "all";
  const fromUrl = new URLSearchParams(window.location.search).get("store");
  if (isBrand(fromUrl)) return fromUrl;
  const stored = window.localStorage.getItem(BRAND_STORAGE_KEY);
  return isBrand(stored) ? stored : "all";
}

/**
 * Brand-scoped admins see only their storefronts. "All Brands" is offered
 * only to admins without a scope: the API asks scoped admins to name a
 * storefront for lists.
 */
function clampBrand(
  brand: BrandFilterValue,
  allowed: CategoryStore[]
): BrandFilterValue {
  if (allowed.length === 0) return brand;
  return brand !== "all" && allowed.includes(brand) ? brand : allowed[0];
}

export function AdminBrandProvider({ children }: { children: React.ReactNode }) {
  const [selectedBrand, setSelectedBrandState] = useState<BrandFilterValue>("all");
  const [admin, setAdmin] = useState<AdminProfile | null>(null);

  useEffect(() => {
    setSelectedBrandState(initialBrand());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      if (!getAdminToken()) {
        setAdmin(null);
        return;
      }
      getAdminMe()
        .then((me) => {
          if (!cancelled) setAdmin(me);
        })
        .catch(() => {});
    };
    load();
    window.addEventListener(ADMIN_SESSION_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(ADMIN_SESSION_EVENT, load);
    };
  }, []);

  const allowedStores = useMemo(() => admin?.allowedStores ?? [], [admin]);

  // Re-clamp once the profile (and its scope) arrives.
  useEffect(() => {
    setSelectedBrandState((prev) => clampBrand(prev, allowedStores));
  }, [allowedStores]);

  const setSelectedBrand = useCallback(
    (brand: BrandFilterValue) => {
      const next = clampBrand(brand, allowedStores);
      setSelectedBrandState(next);
      if (typeof window === "undefined") return;
      window.localStorage.setItem(BRAND_STORAGE_KEY, next);
      // Keep ?store= shareable without a navigation.
      const url = new URL(window.location.href);
      if (next === "all") url.searchParams.delete("store");
      else url.searchParams.set("store", next);
      window.history.replaceState(window.history.state, "", url.toString());
    },
    [allowedStores]
  );

  const brandOptions = useMemo(() => {
    const stores = STOREFRONT_OPTIONS.filter(
      (o) => allowedStores.length === 0 || allowedStores.includes(o.value)
    ).map((o) => ({ value: o.value as BrandFilterValue, label: o.label }));
    return allowedStores.length === 0 ? [ALL_OPTION, ...stores] : stores;
  }, [allowedStores]);

  const can = useCallback(
    (permission: string) =>
      !admin || (admin.effectivePermissions ?? []).includes(permission),
    [admin]
  );

  const value = useMemo<AdminBrandContextValue>(
    () => ({
      selectedBrand,
      setSelectedBrand,
      storeQuery: selectedBrand === "all" ? undefined : selectedBrand,
      brandOptions,
      admin,
      can,
    }),
    [selectedBrand, setSelectedBrand, brandOptions, admin, can]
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
      brandOptions: [ALL_OPTION],
      admin: null,
      can: () => true,
    };
  }
  return ctx;
}
