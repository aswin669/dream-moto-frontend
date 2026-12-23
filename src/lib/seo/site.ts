/**
 * Site identity for SEO: canonical origin, names and brands.
 *
 * Only facts the site already shows publicly belong here. Contact details
 * and addresses are deliberately absent: the frontend has no source for them
 * (store settings are admin-only), and structured data must not invent them.
 */

const DEV_FALLBACK = "http://localhost:3001";

/**
 * The public origin, from NEXT_PUBLIC_SITE_URL (no trailing slash).
 * Production builds fail without it, so canonical URLs, the sitemap and
 * JSON-LD never point at the wrong host.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL is not set. Set it to the public site origin (e.g. https://example.com) for production builds."
    );
  }
  return DEV_FALLBACK;
}

/** An absolute URL on this site; absolute input (e.g. a CDN image) is returned unchanged. */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (pathOrUrl.startsWith("//")) return `https:${pathOrUrl}`;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${getSiteUrl()}${path}`;
}

export const SITE = {
  name: "D-ZONE",
  alternateNames: ["DZONE", "D-Zone"],
  title: "D-ZONE — Everyday Products for a Better Lifestyle | Dream Moto & Decore Dreams",
  description:
    "D-ZONE is an Indian multi-category consumer products company uniting Dream Moto Accessories, Decore Dreams, and Dream Plastics.",
  logo: "/assets/dzone-logo.png",
  ogImage: "/assets/hero-showcase.png",
  locale: "en_IN",
  currency: "INR",
} as const;

export type StoreCode = "d-zone" | "dream-moto" | "dream-decore";

export interface BrandInfo {
  name: string;
  path: string;
  logo?: string;
  /** Verified public profiles only (no placeholder links). */
  sameAs?: string[];
}

/** The company's house brands, keyed by store code. */
export const BRANDS: Record<StoreCode, BrandInfo> = {
  "d-zone": { name: "D-ZONE", path: "/", logo: SITE.logo },
  "dream-moto": {
    name: "Dream Moto",
    path: "/dream-moto-store",
    logo: "/assets/dream-moto-logo.png",
    sameAs: ["https://www.instagram.com/dream_.moto/", "https://www.youtube.com/@dreammoto"],
  },
  "dream-decore": {
    name: "Decore Dreams",
    path: "/dream-decore",
    logo: "/assets/dream-decore-logo.png",
  },
};

export const ORGANIZATION_ID = () => `${getSiteUrl()}/#organization`;
export const WEBSITE_ID = () => `${getSiteUrl()}/#website`;

/** Path of a D-Zone product page. */
export const productPath = (slug: string) => `/shop/${encodeURIComponent(slug)}`;
