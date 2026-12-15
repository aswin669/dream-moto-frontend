import type { CategoryStore } from "@/types/category";

export interface CustomerUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface CustomerSession {
  accessToken: string;
  refreshToken?: string;
  user: CustomerUser;
}

export interface ShippingAddress {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CreateOrderItemInput {
  productId: string;
  originStore?: CategoryStore;
  size?: string;
  color?: string;
  qty: number;
}

export interface CreateOrderPayload {
  originStore?: CategoryStore;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  paymentMethod: "ONLINE" | "COD" | string;
  items: CreateOrderItemInput[];
}

export interface OrderItem {
  id?: string;
  productId: string;
  name?: string;
  sku?: string;
  size?: string;
  color?: string;
  price?: number;
  qty: number;
  image?: string;
}

export interface Order {
  id: string;
  checkoutId?: string;
  orderNumber: string;
  store: CategoryStore;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: ShippingAddress;
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  items: OrderItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateOrderResponse {
  checkoutId: string;
  grandTotal: number;
  orders: Order[];
}
