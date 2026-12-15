export type CategoryStore = "d-zone" | "dream-moto" | "dream-decore";

export const STOREFRONT_OPTIONS: Array<{
  value: CategoryStore;
  label: string;
  short: string;
}> = [
  { value: "d-zone", label: "D-Zone", short: "DZ" },
  { value: "dream-moto", label: "Dream Moto", short: "DM" },
  { value: "dream-decore", label: "Decore Dreams", short: "DD" },
];

/**
 * Storefronts a catalog record is on. `stores` is authoritative; the
 * single legacy `store` column is only a fallback for old rows.
 */
export function storesOf(record: {
  store?: CategoryStore | null;
  stores?: CategoryStore[] | null;
}): CategoryStore[] {
  if (record.stores && record.stores.length > 0) return record.stores;
  return record.store ? [record.store] : [];
}

export function storefrontLabel(store: CategoryStore): string {
  return STOREFRONT_OPTIONS.find((o) => o.value === store)?.label ?? store;
}

export type CategoryStatus = "Active" | "Inactive";

export interface Category {
  id: string;
  store: CategoryStore | null;
  stores?: CategoryStore[];
  name: string;
  slug: string;
  icon: string;
  image: string;
  bannerImage?: string | null;
  description: string;
  subcategories: string[];
  /** Null for top-level categories. */
  parentId?: string | null;
  /** Subcategory rows; present on top-level categories. */
  children?: Category[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  status: CategoryStatus;
  isVisible?: boolean;
  sortOrder: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryPayload {
  store?: CategoryStore;
  stores: CategoryStore[];
  name: string;
  slug: string;
  icon?: string;
  image?: string;
  bannerImage?: string;
  description?: string;
  subcategories: string[];
  status: CategoryStatus;
  isVisible?: boolean;
  sortOrder: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  /** Required (true) to remove a storefront from a category that has products. */
  confirmStoreRemoval?: boolean;
}

export interface SubcategoryPayload {
  name: string;
  slug?: string;
  image?: string | null;
  description?: string | null;
  status?: CategoryStatus;
  isVisible?: boolean;
  sortOrder?: number;
}

/** What removing one storefront from a category would affect. */
export interface CategoryStoreImpact {
  categoryId: string;
  store: CategoryStore;
  productsAffected: number;
  publishedProductsAffected: number;
  /** Published products that would no longer be on any storefront. */
  publishedOnlyOnThisStore: number;
  sample: Array<{ id: string; name: string; sku: string; status: string }>;
}

export interface CategoryListQuery {
  store?: CategoryStore;
  status?: CategoryStatus;
  search?: string;
}
