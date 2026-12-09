import type { CategoryStore } from "@/types/category";

export type ProductStatus = "Active" | "Draft" | "Archived";

export interface ProductCategorySummary {
  id: string;
  name: string;
  slug: string;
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

export interface Product {
  id: string;
  store: CategoryStore;
  categoryId: string;
  category?: ProductCategorySummary | null;
  subcategory?: string;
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
  tag?: string;
  image?: string;
  gallery?: string[];
  description?: string;
  specs?: Record<string, string>;
  sizes?: string[];
  colors?: string[];
  rating?: number;
  ratingCount?: number;
  variants?: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductPayload {
  store: CategoryStore;
  categoryId: string;
  subcategory?: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  oldPrice?: number | null;
  status: ProductStatus;
  isFeatured?: boolean;
  isBestseller?: boolean;
  tag?: string;
  image?: string;
  gallery?: string[];
  description?: string;
  specs?: Record<string, string>;
  sizes?: string[];
  colors?: string[];
  stock?: number;
  variants?: ProductVariant[];
}

export interface ProductListQuery {
  store?: CategoryStore;
  categoryId?: string;
  status?: ProductStatus;
  isFeatured?: boolean;
  lowStock?: boolean;
  lowStockThreshold?: number;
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
  store: CategoryStore;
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
