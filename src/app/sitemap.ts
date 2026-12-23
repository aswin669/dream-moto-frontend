import type { MetadataRoute } from "next";
import { getAllShopProducts } from "@/lib/seo/serverCatalog";
import { absoluteUrl, productPath } from "@/lib/seo/site";

/** Regenerated at most hourly. */
export const revalidate = 3600;

const STATIC_PAGES: Array<{ path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/shop", priority: 0.9, changeFrequency: "daily" },
  { path: "/dream-moto-store", priority: 0.8, changeFrequency: "weekly" },
  { path: "/dream-decore", priority: 0.8, changeFrequency: "weekly" },
  { path: "/affiliate", priority: 0.5, changeFrequency: "monthly" },
  { path: "/affiliate/apply", priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PAGES.map((p) => ({
    url: absoluteUrl(p.path),
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));

  try {
    const products = await getAllShopProducts(revalidate);
    const seen = new Set<string>();
    for (const p of products) {
      if (!p.slug || seen.has(p.slug)) continue;
      seen.add(p.slug);
      const lastModified = p.updatedAt ? new Date(p.updatedAt) : undefined;
      entries.push({
        url: absoluteUrl(productPath(p.slug)),
        lastModified: lastModified && !Number.isNaN(lastModified.getTime()) ? lastModified : undefined,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch (e) {
    // The API being down must not break the build or the sitemap: serve the static pages.
    console.error("[sitemap] could not load products:", e instanceof Error ? e.message : e);
  }

  return entries;
}
