export type CategoryStore = "dream-moto" | "dream-decore";

export type CategoryStatus = "Active" | "Inactive";

export interface Category {
  id: string;
  store: CategoryStore;
  name: string;
  slug: string;
  icon: string;
  image: string;
  description: string;
  subcategories: string[];
  status: CategoryStatus;
  sortOrder: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryPayload {
  store: CategoryStore;
  name: string;
  slug: string;
  icon?: string;
  image?: string;
  description?: string;
  subcategories: string[];
  status: CategoryStatus;
  sortOrder: number;
}

export interface CategoryListQuery {
  store?: CategoryStore;
  status?: CategoryStatus;
  search?: string;
}
