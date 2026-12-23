import '../../dzone.css';
import '../../dzone-home.css';
import { notFound, permanentRedirect } from 'next/navigation';
import DzoneHome from '../../../components/DzoneHome';
import BreadcrumbJsonLd from '@/components/seo/BreadcrumbJsonLd';
import ProductJsonLd from '@/components/seo/ProductJsonLd';
import { NOINDEX, pageMetadata } from '@/lib/seo/metadata';
import { productImages, truncate } from '@/lib/seo/schema';
import {
  getProductForPage,
  getProductReviewsForPage,
} from '@/lib/seo/serverCatalog';
import { productPath } from '@/lib/seo/site';

// Must be a literal (Next.js segment config); keep in step with CATALOG_REVALIDATE_SECONDS.
export const revalidate = 300;

// No pages are built ahead of time; each product page is rendered on its first
// request, then cached and refreshed in the background (ISR).
export async function generateStaticParams() {
  return [];
}

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

const plain = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProductForPage(slug);
  if (!product) return { title: 'Product not found | D-ZONE', ...NOINDEX };

  const name = plain(product.seoTitle) || plain(product.name);
  const description =
    plain(product.seoDescription) ||
    (plain(product.description) ? truncate(plain(product.description), 155) : `Buy ${plain(product.name)} from D-ZONE.`);
  return pageMetadata({
    title: `${name} | D-ZONE`,
    description,
    path: productPath(product.slug),
    images: productImages(product)
      .slice(0, 4)
      .map((url) => ({ url, alt: plain(product.name) })),
  });
}

/**
 * A D-Zone product page: the shop opened on one product, rendered on the
 * server with its Product and BreadcrumbList structured data.
 */
export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await getProductForPage(slug);
  if (!product) notFound();
  // The API also accepts a product id: send those to the canonical slug address.
  if (product.slug && product.slug !== slug && product.slug !== safeDecode(slug)) {
    permanentRedirect(productPath(product.slug));
  }

  const reviews = await getProductReviewsForPage(product.id);

  return (
    <>
      <ProductJsonLd product={product} reviews={reviews} />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Shop', path: '/shop' },
          { name: plain(product.name) },
        ]}
      />
      <DzoneHome startInShop initialShopProduct={product} initialReviews={reviews} />
    </>
  );
}
