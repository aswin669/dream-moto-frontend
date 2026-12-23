/**
 * Schema.org JSON-LD builders. Pure functions: data in, plain objects out.
 *
 * Rules every builder follows:
 * - only fields backed by real data; empty/missing values are dropped, never guessed
 * - every URL is absolute
 * - values mirror what the page shows (price, stock, ratings, reviews)
 */
import type { Product } from "@/types/product";
import type { ProductReview } from "@/lib/reviewsApi";
import { priceFor, productOptions, stockFor } from "@/lib/productOptions";
import {
  BRANDS,
  ORGANIZATION_ID,
  SITE,
  WEBSITE_ID,
  absoluteUrl,
  getSiteUrl,
  productPath,
  type StoreCode,
} from "@/lib/seo/site";

export type JsonLdValue =
  | string
  | number
  | boolean
  | null
  | JsonLdValue[]
  | { [key: string]: JsonLdValue };
export type JsonLdObject = { [key: string]: JsonLdValue };

/** Drops undefined, null, empty strings and empty arrays (recursively), so optional fields vanish cleanly. */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .map((v) => compact(v))
      .filter((v) => !isEmpty(v)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const c = compact(v);
      if (!isEmpty(c)) out[k] = c;
    }
    return out as T;
  }
  return value;
}

function isEmpty(v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v as object).length === 0;
  if (typeof v === "number") return !Number.isFinite(v);
  return false;
}

const text = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.replace(/\s+/g, " ").trim();
  return t || undefined;
};

/** Up to `max` characters, cut at a word boundary. */
export function truncate(v: string, max: number): string {
  if (v.length <= max) return v;
  const cut = v.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/* Site-wide: Organization + WebSite (emitted once, from the root layout) */
/* ------------------------------------------------------------------ */

export function organizationSchema(): JsonLdObject {
  const site = getSiteUrl();
  const brands = (Object.keys(BRANDS) as StoreCode[])
    .filter((code) => code !== "d-zone")
    .map((code) => {
      const b = BRANDS[code];
      return {
        "@type": "Brand",
        name: b.name,
        url: absoluteUrl(b.path),
        logo: b.logo ? absoluteUrl(b.logo) : undefined,
        sameAs: b.sameAs,
      };
    });
  return compact({
    "@type": "Organization",
    "@id": ORGANIZATION_ID(),
    name: SITE.name,
    alternateName: [...SITE.alternateNames],
    url: `${site}/`,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(SITE.logo),
    },
    description: SITE.description,
    brand: brands,
  }) as JsonLdObject;
}

export function websiteSchema(): JsonLdObject {
  return compact({
    "@type": "WebSite",
    "@id": WEBSITE_ID(),
    url: `${getSiteUrl()}/`,
    name: SITE.name,
    alternateName: [...SITE.alternateNames],
    description: SITE.description,
    inLanguage: "en-IN",
    publisher: { "@id": ORGANIZATION_ID() },
  }) as JsonLdObject;
}

/** One `@graph` document for the root layout. */
export function siteGraph(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@graph": [organizationSchema(), websiteSchema()],
  };
}

/* ------------------------------------------------------------------ */
/* BreadcrumbList                                                       */
/* ------------------------------------------------------------------ */

export interface BreadcrumbItem {
  name: string;
  /** Omit for the current page (last item). */
  path?: string;
}

export function breadcrumbSchema(items: BreadcrumbItem[]): JsonLdObject {
  return compact({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items
      .filter((i) => text(i.name))
      .map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: text(item.name),
        item: item.path ? absoluteUrl(item.path) : undefined,
      })),
  }) as JsonLdObject;
}

/* ------------------------------------------------------------------ */
/* Product                                                              */
/* ------------------------------------------------------------------ */

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/** Product image URLs, as shown on the page: main image first, gallery after, no duplicates. */
export function productImages(p: Pick<Product, "image" | "gallery">): string[] {
  const list = [p.image, ...(Array.isArray(p.gallery) ? p.gallery : [])]
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter(Boolean)
    .map(absoluteUrl);
  return [...new Set(list)];
}

/**
 * The price the product page shows before the shopper picks anything.
 * Mirrors DzoneShop: a size/colour with a single choice is pre-selected.
 */
export function initialDisplayPrice(p: Product): number {
  const opts = productOptions(p);
  const size = opts.sizes.length === 1 ? opts.sizes[0] : "";
  const color = opts.colors.length === 1 ? opts.colors[0] : "";
  return Number(priceFor(p, size, color));
}

/** In stock when the page would enable "Add to Cart" (same rule as DzoneShop). */
export function isInStock(p: Product): boolean {
  return Number(stockFor(p, "", "")) > 0;
}

function reviewAuthor(r: ProductReview): string | undefined {
  return text(r.authorName) || text(r.customerName) || text(r.user?.name) || text(r.customer?.name);
}

const MAX_REVIEWS_IN_SCHEMA = 5;

/**
 * Product + Offer (or AggregateOffer when variants are priced differently),
 * AggregateRating and Review.
 *
 * `reviews`: the approved reviews rendered on the page. `null` means they
 * could not be loaded server-side; the stored rating summary (also computed
 * from approved reviews only) is used then, without individual reviews.
 */
export function productSchema(p: Product, reviews: ProductReview[] | null): JsonLdObject {
  const url = absoluteUrl(productPath(p.slug));
  const available = isInStock(p);
  const availability = available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const seller = { "@id": ORGANIZATION_ID() };

  // Offer(s)
  const basePrice = Number(p.price);
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const variantPrices = variants
    .map((v) => (v.price != null ? Number(v.price) : basePrice))
    .filter((n) => Number.isFinite(n) && n > 0);
  const distinct = [...new Set(variantPrices)];
  let offers: Record<string, unknown> | undefined;
  if (distinct.length > 1) {
    offers = {
      "@type": "AggregateOffer",
      url,
      priceCurrency: SITE.currency,
      lowPrice: money(Math.min(...distinct)),
      highPrice: money(Math.max(...distinct)),
      offerCount: variants.length,
      availability,
      itemCondition: "https://schema.org/NewCondition",
      seller,
    };
  } else {
    const price = initialDisplayPrice(p);
    if (Number.isFinite(price) && price > 0) {
      offers = {
        "@type": "Offer",
        url,
        priceCurrency: SITE.currency,
        price: money(price),
        availability,
        itemCondition: "https://schema.org/NewCondition",
        seller,
      };
    }
  }

  // Ratings: what the page's review section shows.
  let aggregateRating: Record<string, unknown> | undefined;
  let review: Record<string, unknown>[] | undefined;
  if (reviews && reviews.length > 0) {
    const valid = reviews.filter((r) => Number(r.rating) >= 1 && Number(r.rating) <= 5);
    if (valid.length > 0) {
      const avg = valid.reduce((s, r) => s + Number(r.rating), 0) / valid.length;
      aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: Number(avg.toFixed(1)),
        reviewCount: valid.length,
        bestRating: 5,
        worstRating: 1,
      };
    }
    review = valid
      .filter((r) => reviewAuthor(r) && text(r.comment))
      .slice(0, MAX_REVIEWS_IN_SCHEMA)
      .map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: reviewAuthor(r) },
        name: text(r.title),
        reviewBody: text(r.comment),
        datePublished: r.createdAt ? r.createdAt.slice(0, 10) : undefined,
        reviewRating: {
          "@type": "Rating",
          ratingValue: Number(r.rating),
          bestRating: 5,
          worstRating: 1,
        },
      }));
  } else if (reviews === null && Number(p.ratingCount) > 0 && Number(p.rating) > 0) {
    aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(Number(p.rating).toFixed(1)),
      reviewCount: Number(p.ratingCount),
      bestRating: 5,
      worstRating: 1,
    };
  }

  const brand = p.store ? BRANDS[p.store as StoreCode] : undefined;

  return compact({
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    url,
    name: text(p.name),
    description: text(p.description) ? truncate(text(p.description)!, 5000) : undefined,
    sku: text(p.sku),
    image: productImages(p),
    category: text(p.category?.name),
    brand: brand ? { "@type": "Brand", name: brand.name } : undefined,
    offers,
    aggregateRating,
    review,
  }) as JsonLdObject;
}

/* ------------------------------------------------------------------ */
/* Listing pages: CollectionPage + ItemList                             */
/* ------------------------------------------------------------------ */

export function collectionPageSchema(opts: {
  path: string;
  name: string;
  description?: string;
  products: Array<Pick<Product, "slug" | "name">>;
}): JsonLdObject {
  const url = absoluteUrl(opts.path);
  return compact({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    isPartOf: { "@id": WEBSITE_ID() },
    mainEntity:
      opts.products.length > 0
        ? {
            "@type": "ItemList",
            numberOfItems: opts.products.length,
            itemListElement: opts.products.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              url: absoluteUrl(productPath(p.slug)),
              name: text(p.name),
            })),
          }
        : undefined,
  }) as JsonLdObject;
}
