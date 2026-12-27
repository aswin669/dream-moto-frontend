import type { OrderAffiliateInfo } from "@/types/affiliate";
import type { CategoryStore } from "@/types/category";

export interface CustomerUser {
  id: string;
  email: string;
  name: string;
  role: string;
  phone?: string | null;
  emailVerified?: boolean;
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
  /** Item total on screen; the server answers PRICE_CHANGED if it is now higher. */
  expectedSubtotal?: number;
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

export type ReturnStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED";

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
  /** Courier tracking page, set when the parcel is booked through Shiprocket. */
  trackingUrl?: string | null;
  currentStage?: number;
  trackingStages?: Array<{ name: string; time: string; done: boolean; desc?: string }>;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  invoiceNumber?: string | null;
  invoicedAt?: string | null;
  /** The customer's request to send this order back, if there is one. */
  returnRequest?: { status: ReturnStatus; adminNote: string | null } | null;
  /** Until when a return can be asked for; null when it cannot. */
  returnBy?: string | null;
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
  /** Razorpay's report on a gateway refund: pending, processed or failed. */
  gatewayStatus?: string | null;
  gatewayStatusAt?: string | null;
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

export type ShipmentStatus =
  | "CREATED"
  | "AWB_ASSIGNED"
  | "PICKUP_SCHEDULED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "UNDELIVERED"
  | "RTO_INITIATED"
  | "RTO_DELIVERED"
  | "CANCELLED"
  | "LOST";

export interface ShipmentEvent {
  id: string;
  status: ShipmentStatus;
  rawStatus: string;
  location: string | null;
  description: string | null;
  occurredAt: string;
  source: string;
}

export interface Shipment {
  id: string;
  orderId: string;
  provider: string;
  providerOrderId: string | null;
  providerShipmentId: string | null;
  awb: string | null;
  courierId: number | null;
  courierName: string | null;
  status: ShipmentStatus;
  rawStatus: string | null;
  paymentMode: string;
  codAmount: number;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  freightCharge: number | null;
  labelUrl: string | null;
  manifestUrl: string | null;
  invoiceUrl: string | null;
  estimatedDelivery: string | null;
  pickupScheduledAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  lastEventAt: string | null;
  trackingUrl: string | null;
  createdAt: string;
  events: ShipmentEvent[];
}

export interface PackageSize {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface ShipmentView {
  /** False when Shiprocket is not configured on the server. */
  enabled: boolean;
  shipment: Shipment | null;
  history: Shipment[];
  suggestedPackage: PackageSize;
  /** Items without a packed weight; the default was used for them. */
  missingWeights: string[];
}

export interface CourierOption {
  courierId: number;
  name: string;
  rate: number;
  codAvailable: boolean;
  etaDays: number | null;
  etd: string | null;
  rating: number | null;
  recommended: boolean;
}

export interface BulkShipResult {
  results: Array<{ orderId: string; ok: boolean; awb?: string | null; error?: string }>;
  labelUrl: string | null;
}
