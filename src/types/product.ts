import type { CategoryStore } from "@/types/category";

export type ProductStatus = "Active" | "Draft" | "Archived";

export interface ProductCategorySummary {
  id: string;
  name: string;
  slug: string;
}

export interface ProductDimensions {
  length?: number | null;
  width?: number | null;
  height?: number | null;
  unit?: string | null;
}

export interface ProductVariant {
  id?: string;
  productId?: string;
  size: string;
  color: string;
  sku: string;
  price?: number | null;
  stock: number;
}

/** The category a product is filed under on one storefront. */
export interface ProductPlacement {
  store: CategoryStore;
  categoryId: string;
  subcategoryId?: string | null;
  category?: { id: string; name: string; slug: string } | null;
  subcategory?: { id: string; name: string; slug: string } | null;
}

export interface ProductPlacementInput {
  store: CategoryStore;
  categoryId: string;
  subcategoryId?: string | null;
}

export interface Product {
  id: string;
  store: CategoryStore | null;
  stores?: CategoryStore[];
  categoryId: string;
  category?: ProductCategorySummary | null;
  subcategory?: string;
  subcategoryId?: string | null;
  /** Category per storefront; falls back to categoryId where absent. */
  placements?: ProductPlacement[];
  name: string;
  slug: string;
  sku: string;
  price: number;
  oldPrice?: number | null;
  discount?: number;
  stock: number;
  status: ProductStatus;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival?: boolean;
  tag?: string;
  image?: string;
  gallery?: string[];
  description?: string;
  specs?: Record<string, string>;
  sizes?: string[];
  colors?: string[];
  weight?: string | null;
  dimensions?: ProductDimensions | null;
  /** Packed weight for courier booking, in grams. */
  shippingWeightGrams?: number | null;
  /** Packed box size for courier booking, in cm. */
  packageLengthCm?: number | null;
  packageWidthCm?: number | null;
  packageHeightCm?: number | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  rating?: number;
  ratingCount?: number;
  variants?: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductPayload {
  store?: CategoryStore;
  stores: CategoryStore[];
  categoryId: string;
  subcategory?: string;
  /** Subcategory row id; null clears it. Takes precedence over `subcategory`. */
  subcategoryId?: string | null;
  /** Category per ticked storefront. */
  placements?: ProductPlacementInput[];
  name: string;
  slug: string;
  sku: string;
  price: number;
  oldPrice?: number | null;
  status: ProductStatus;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  tag?: string;
  image?: string;
  gallery?: string[];
  description?: string;
  specs?: Record<string, string>;
  sizes?: string[];
  colors?: string[];
  weight?: string | null;
  dimensions?: ProductDimensions | null;
  /** Packed weight for courier booking, in grams. */
  shippingWeightGrams?: number | null;
  /** Packed box size for courier booking, in cm. */
  packageLengthCm?: number | null;
  packageWidthCm?: number | null;
  packageHeightCm?: number | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  stock?: number;
  variants?: ProductVariant[];
}

export interface ProductListQuery {
  store?: CategoryStore;
  categoryId?: string;
  subcategoryId?: string;
  status?: ProductStatus;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  lowStock?: boolean;
  lowStockThreshold?: number;
  stock?: "in" | "low" | "out";
  search?: string;
  page?: number;
  limit?: number;
}

export interface ProductListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductListResult {
  data: Product[];
  meta: ProductListMeta;
}

export interface LowStockItem {
  productId: string;
  productName: string;
  store: CategoryStore | null;
  sku: string;
  productStock: number;
  variantId?: string | null;
  variantSku?: string | null;
  size?: string | null;
  color?: string | null;
  stock: number;
}

export interface LowStockMeta {
  threshold: number;
  count: number;
}

export interface LowStockResult {
  data: LowStockItem[];
  meta: LowStockMeta;
}

export interface UploadedMedia {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface StorefrontChange {
  add?: CategoryStore[];
  remove?: CategoryStore[];
}
