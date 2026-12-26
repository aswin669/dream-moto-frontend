import '../../dzone.css';
import '../../dzone-home.css';
import { notFound, permanentRedirect } from 'next/navigation';
import { connection } from 'next/server';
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
  // Render per request; the product data itself stays cached (serverCatalog).
  // A page cached as a whole answers a slow API with a bare 500 instead of
  // error.js, which finishes loading in the browser.
  await connection();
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
