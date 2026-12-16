import type { OrderAffiliateInfo } from "@/types/affiliate";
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
  couponCode?: string;
  /** Referral captured from a ?ref= link. */
  affiliate?: { code: string; clickId: string } | null;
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
  discount?: number;
  couponCode?: string | null;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  courier?: string | null;
  awb?: string | null;
  currentStage?: number;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  invoiceNumber?: string | null;
  invoicedAt?: string | null;
  items: OrderItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateOrderResponse {
  checkoutId: string;
  grandTotal: number;
  orders: Order[];
}

export type RefundStatus = "PENDING" | "PROCESSING" | "PROCESSED" | "REJECTED";

export interface OrderRefund {
  id: string;
  orderId: string;
  amount: number;
  reason: string;
  status: RefundStatus;
  method: "GATEWAY" | "MANUAL" | null;
  restockItems: Array<{ orderItemId: string; qty: number }>;
  restocked: boolean;
  gatewayRefundId: string | null;
  reference: string | null;
  note: string | null;
  requestedByName: string | null;
  processedByName: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface OrderPayment {
  id: string;
  checkoutId: string;
  gateway: string;
  gatewayOrderId: string;
  gatewayPaymentId: string | null;
  amount: number;
  currency: string;
  status: "CREATED" | "PAID";
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStatusEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  actor: "CUSTOMER" | "ADMIN" | "SYSTEM";
  adminName: string | null;
  note: string | null;
  createdAt: string;
}

export interface AdminOrderDetail extends Order {
  user: { id: string; name: string | null; email: string; phone: string | null } | null;
  statusHistory: OrderStatusEvent[];
  refunds: OrderRefund[];
  payments: OrderPayment[];
  refundableAmount: number;
  /** The influencer credited for this order, if any. */
  affiliate?: OrderAffiliateInfo | null;
}
