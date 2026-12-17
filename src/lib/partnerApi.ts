import { API_BASE_URL } from "@/lib/adminAuth";
import { buildApiError, type ApiErrorPayload } from "@/lib/apiError";
import type { ApplicationStatus, SocialPlatform } from "@/types/affiliate";

/** Public partner-programme API (no login). */

export interface PartnerProgram {
  commissionRate: number;
  cookieDays: number;
  termsVersion: string;
  termsUrl: string | null;
  privacyUrl: string | null;
  captchaRequired: boolean;
}

export interface ApplicationSocialInput {
  platform: SocialPlatform;
  url: string;
  handle?: string | null;
  followers: number;
  engagementRate?: number | null;
  primaryCategory?: string | null;
}

export interface ApplicationInput {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  profilePhotoUploadId?: string | null;
  socialProfiles: ApplicationSocialInput[];
  contentCategories: string[];
  audienceCountry: string;
  audienceAgeGroup: string;
  introduction: string;
  whyCollaborate: string;
  previousCollaborations?: string | null;
  portfolioUrl?: string | null;
  mediaKitUploadId?: string | null;
  preferredCollabTypes: string[];
  preferredContact: "EMAIL" | "PHONE" | "WHATSAPP";
  acceptTerms: boolean;
  acceptPrivacy: boolean;
  termsVersion: string;
  captchaToken?: string | null;
}

export interface PublicApplicationStatus {
  applicationNumber: string;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  message: string;
  infoRequestNote: string | null;
}

export interface InfoRequest {
  applicationNumber: string;
  firstName: string;
  message: string;
  expiresAt: string;
}

const BASE = `${API_BASE_URL}/api/affiliate`;

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: init.body && !isForm ? { "Content-Type": "application/json" } : undefined,
  });
  const json = (await res.json().catch(() => null)) as ({ status: string; data?: T } & ApiErrorPayload) | null;
  if (res.status === 429) {
    throw buildApiError(429, { status: "error", message: "Too many attempts. Please wait a while and try again." });
  }
  if (!res.ok || !json || json.status !== "success") throw buildApiError(res.status, json);
  return json.data as T;
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const partnerApi = {
  program: () => call<PartnerProgram>("/program"),

  upload: (kind: "PHOTO" | "MEDIA_KIT", file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return call<{ uploadId: string }>(`/uploads?kind=${kind}`, { method: "POST", body: fd });
  },

  apply: (input: ApplicationInput) =>
    call<{ applicationNumber: string; status: ApplicationStatus }>("/applications", post(input)),

  status: (applicationNumber: string, email: string) =>
    call<PublicApplicationStatus>("/applications/status", post({ applicationNumber, email })),

  infoRequest: (token: string) =>
    call<InfoRequest>(`/applications/respond?token=${encodeURIComponent(token)}`),

  respond: (input: { token: string; response: string; portfolioUrl?: string | null; mediaKitUploadId?: string | null }) =>
    call<{ applicationNumber: string; status: ApplicationStatus }>("/applications/respond", post(input)),
};
