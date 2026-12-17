import type { CategoryStore } from "@/types/category";

export type DateRangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export interface DateRangeValue {
  preset: DateRangePreset;
  from?: string;
  to?: string;
}

export type InfluencerStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type SocialPlatform =
  | "INSTAGRAM"
  | "YOUTUBE"
  | "FACEBOOK"
  | "TIKTOK"
  | "X"
  | "WEBSITE"
  | "OTHER";
export type AffiliateSource = "LINK" | "COUPON";
export type CommissionStatus = "PENDING" | "APPROVED" | "PAID" | "REVERSED";
export type PayoutStatus = "PENDING" | "PAID" | "CANCELLED";
export type PayoutMethod = "UPI" | "BANK_TRANSFER" | "OTHER";
export type CouponType = "PERCENTAGE" | "FIXED";

export interface SocialProfile {
  id?: string;
  platform: SocialPlatform;
  url: string;
  handle: string | null;
  followers: number | null;
}

export interface InfluencerStats {
  clicks: number;
  orders: number;
  revenue: number;
  pending: number;
  approved: number;
  paid: number;
}

export interface Influencer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  city: string | null;
  country: string | null;
  niche: string | null;
  notes: string | null;
  referralCode: string;
  commissionRate: number;
  cookieDays: number;
  status: InfluencerStatus;
  statusReason: string | null;
  statusChangedAt: string | null;
  socialProfiles: SocialProfile[];
  createdAt: string;
  updatedAt: string;
  stats?: InfluencerStats;
}

export interface InfluencerMonthlyPoint {
  month: string; // YYYY-MM
  clicks: number;
  orders: number;
  revenue: number;
  commission: number;
}

export interface AffiliateCoupon {
  id: string;
  code: string;
  store: CategoryStore | null;
  type: CouponType;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  expiryDate: string;
  isActive: boolean;
  pausedByInfluencer: boolean;
  influencerId: string;
  influencerName: string;
  createdAt: string;
}

export interface InfluencerDetail extends Influencer {
  stats: InfluencerStats;
  monthly: InfluencerMonthlyPoint[];
  coupons: AffiliateCoupon[];
}

export interface ReferralClick {
  id: string;
  influencerId: string;
  influencerName: string;
  referralCode: string;
  store: CategoryStore;
  landingPath: string | null;
  visitorId: string;
  referrer: string | null;
  createdAt: string;
  orderNumbers: string[];
}

export interface Commission {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  influencerId: string;
  influencerName: string;
  referralCode: string;
  store: CategoryStore;
  source: AffiliateSource;
  clickId: string | null;
  couponCode: string | null;
  orderTotal: number;
  baseAmount: number;
  rate: number;
  refundedAmount: number;
  amount: number;
  status: CommissionStatus;
  lockUntil: string | null;
  approvedAt: string | null;
  reversedAt: string | null;
  reversedReason: string | null;
  payoutId: string | null;
  payoutReference: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface Payout {
  id: string;
  reference: string;
  influencerId: string;
  influencerName: string;
  amount: number;
  method: PayoutMethod;
  transactionRef: string | null;
  notes: string | null;
  status: PayoutStatus;
  paidAt: string | null;
  commissionIds: string[];
  createdAt: string;
}

export interface AffiliateOverview {
  influencers: { active: number; inactive: number; suspended: number };
  clicks: number;
  orders: number;
  revenue: number;
  conversionRate: number;
  commissions: Record<CommissionStatus, number>;
  byStore: Array<{ store: CategoryStore; orders: number; revenue: number; commission: number }>;
  topInfluencers: Array<{
    influencerId: string;
    name: string;
    referralCode: string;
    orders: number;
    revenue: number;
    commission: number;
  }>;
}

export interface OrderAffiliateInfo {
  commissionId: string;
  influencerId: string;
  influencerName: string;
  referralCode: string;
  source: AffiliateSource;
  couponCode: string | null;
  amount: number;
  status: CommissionStatus;
}

/** "PENDING" -> "Pending", "BANK_TRANSFER" -> "Bank Transfer" (also StatusBadge keys). */
export function label(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// ---------------------------------------------------------------------------
// Partner applications (Phase 5)
// ---------------------------------------------------------------------------

export type ApplicationStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "INFO_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "PENDING",
  "UNDER_REVIEW",
  "INFO_REQUESTED",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];

export const OPEN_APPLICATION_STATUSES: ApplicationStatus[] = ["PENDING", "UNDER_REVIEW", "INFO_REQUESTED"];

export interface ApplicationListItem {
  id: string;
  applicationNumber: string;
  status: ApplicationStatus;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  primaryPlatform: SocialPlatform | null;
  totalFollowers: number;
  contentCategories: string[];
  profilePhotoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationSocialProfile {
  id: string;
  platform: SocialPlatform;
  url: string;
  handle: string | null;
  followers: number;
  engagementRate: number | null;
  primaryCategory: string | null;
}

export interface ApplicationEvent {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actor: "APPLICANT" | "ADMIN" | "SYSTEM";
  adminName: string | null;
  note: string | null;
  createdAt: string;
}

export interface ApplicationNote {
  id: string;
  body: string;
  adminName: string | null;
  createdAt: string;
}

export interface ApplicationDetail extends ApplicationListItem {
  audienceCountry: string;
  audienceAgeGroup: string;
  introduction: string;
  whyCollaborate: string;
  previousCollaborations: string | null;
  portfolioUrl: string | null;
  mediaKitUrl: string | null;
  preferredCollabTypes: string[];
  preferredContact: string;
  termsVersion: string;
  termsAcceptedAt: string;
  privacyAcceptedAt: string;
  infoRequestedAt: string | null;
  infoRequestNote: string | null;
  infoResponse: string | null;
  infoRespondedAt: string | null;
  reviewedAt: string | null;
  reviewedByName: string | null;
  rejectionReason: string | null;
  socialProfiles: ApplicationSocialProfile[];
  events: ApplicationEvent[];
  notes: ApplicationNote[];
  influencer: { id: string; referralCode: string; status: string } | null;
  related: Array<{ id: string; applicationNumber: string; status: ApplicationStatus; createdAt: string }>;
}

export interface AffiliateProgramConfig {
  defaultCommissionRate: number;
  cookieDays: number;
  termsVersion: string;
  termsUrl: string | null;
  privacyUrl: string | null;
  duplicateCheck: {
    byEmail: boolean;
    byPhone: boolean;
    bySocialUrl: boolean;
    reapplyAfterRejectionDays: number;
    blockIfActiveInfluencer: boolean;
  };
}
