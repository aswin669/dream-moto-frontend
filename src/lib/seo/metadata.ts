import type { Metadata } from "next";
import { SITE } from "@/lib/seo/site";

/**
 * Page metadata with matching title/description across <title>, Open Graph
 * and Twitter, plus a canonical URL. Next.js replaces (rather than merges) a
 * parent's openGraph/twitter objects, so each page sets the full set here.
 * Relative paths resolve against `metadataBase` from the root layout.
 */
export function pageMetadata(opts: {
  title: string;
  description?: string;
  /** Canonical path, e.g. "/shop". */
  path: string;
  images?: Array<{ url: string; alt?: string }>;
  noindex?: boolean;
}): Metadata {
  const description = opts.description || SITE.description;
  const images = opts.images?.length ? opts.images : [{ url: SITE.ogImage, alt: SITE.name }];
  return {
    title: opts.title,
    description,
    alternates: { canonical: opts.path },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: SITE.locale,
      url: opts.path,
      title: opts.title,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description,
      images: images.map((i) => i.url),
    },
    ...(opts.noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** For private or transactional pages: keep them out of search results. */
export const NOINDEX: Metadata = { robots: { index: false, follow: false } };
