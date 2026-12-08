export type InfluencerStatus = "Active" | "Inactive" | "Suspended";
export type CouponStatus = "Active" | "Inactive" | "Expired";
export type DiscountType = "Percentage" | "Fixed";
export type CommissionStatus = "Pending" | "Approved" | "Paid" | "Reversed" | "On Hold";
export type PayoutStatus = "Pending" | "Completed";
export type PaymentMethod = "UPI" | "Bank Transfer";
export type DateRangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export interface DateRangeValue {
  preset: DateRangePreset;
  from?: string;
  to?: string;
}

export interface Influencer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  instagramUrl: string;
  youtubeUrl: string;
  referralCode: string;
  commissionRate: number;
  status: InfluencerStatus;
  joinedDate: string;
  city: string;
  niche: string;
  notes: string;
  referralClicks: number;
  ordersCount: number;
  revenueGenerated: number;
  monthlyPerformance: Array<{
    month: string;
    clicks: number;
    conversions: number;
    revenue: number;
  }>;
}

export interface ReferralVisit {
  id: string;
  visitorId: string;
  influencerId: string;
  referralCode: string;
  landingPage: string;
  source: "Instagram" | "YouTube" | "WhatsApp" | "Direct" | "Blog";
  clickDate: string;
  attributionExpiry: string;
  converted: boolean;
  orderNumber?: string;
}

export interface AffiliateCoupon {
  id: string;
  code: string;
  influencerId: string;
  discountType: DiscountType;
  discountValue: number;
  usageCount: number;
  maxUsage: number;
  startDate: string;
  expiryDate: string;
  status: CouponStatus;
}

export interface Commission {
  id: string;
  influencerId: string;
  orderNumber: string;
  orderAmount: number;
  commissionRate: number;
  commissionAmount: number;
  createdDate: string;
  status: CommissionStatus;
  productSummary: string;
  storefront: "D-Zone" | "Dream Moto" | "Decore Dreams";
  reversalReason?: string;
  payoutId?: string;
}

export interface Payout {
  id: string;
  reference: string;
  influencerId: string;
  commissionIds: string[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  payoutDate: string;
  status: PayoutStatus;
  notes?: string;
}
