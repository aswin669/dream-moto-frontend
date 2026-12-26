/**
 * Catalogue reads for server-rendered SEO pages (product page, /shop, sitemap).
 *
 * Wraps the existing public API client with:
 * - React `cache()`, so generateMetadata and the page share one request
 * - ISR revalidation, so pages stay fresh without hitting the API per visit
 * - a timeout, so a cold API start can't hang rendering indefinitely
 */
import { cache } from "react";
import { ApiError } from "@/lib/apiError";
import { getPublicProduct, getPublicProducts } from "@/lib/publicApi";
import { getProductReviews, type ProductReview } from "@/lib/reviewsApi";
import type { Product } from "@/types/product";

export const CATALOG_REVALIDATE_SECONDS = 300;
// The API's free host sleeps when idle and takes about a minute to wake. Live
// pages give up early and finish loading in the browser (shop/[slug]/error.js);
// in development just wait, so the error overlay doesn't appear.
const TIMEOUT_MS = process.env.NODE_ENV === "production" ? 8000 : 90000;

const serverInit = (revalidate = CATALOG_REVALIDATE_SECONDS): RequestInit => ({
  next: { revalidate },
  signal: AbortSignal.timeout(TIMEOUT_MS),
});

/** The D-Zone product for a slug, or null when the API says it doesn't exist (404). Other errors throw. */
export const getProductForPage = cache(async (slug: string): Promise<Product | null> => {
  try {
    return await getPublicProduct(slug, "d-zone", serverInit());
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
});

/**
 * Approved reviews for the product page. `null` when they couldn't be loaded:
 * the page then fetches them in the browser, and the JSON-LD falls back to the
 * stored rating summary.
 */
export const getProductReviewsForPage = cache(
  async (productId: string): Promise<ProductReview[] | null> => {
    try {
      return await getProductReviews(productId, serverInit());
    } catch {
      return null;
    }
  }
);

/** A first page of D-Zone products for the /shop ItemList; empty on failure. */
export const getShopListingForPage = cache(async (limit = 24): Promise<Product[]> => {
  try {
    const res = await getPublicProducts({ store: "d-zone", limit }, serverInit());
    return res.data;
  } catch {
    return [];
  }
});

/** Every active D-Zone product (for the sitemap). Throws if the first page fails. */
export async function getAllShopProducts(revalidate: number): Promise<Product[]> {
  const all: Product[] = [];
  const limit = 100; // API maximum
  let page = 1;
  let totalPages = 1;
  do {
    const res = await getPublicProducts({ store: "d-zone", page, limit }, serverInit(revalidate));
    all.push(...res.data);
    totalPages = Math.max(1, Number(res.meta?.totalPages) || 1);
    page += 1;
  } while (page <= totalPages && page <= 50);
  return all;
}
