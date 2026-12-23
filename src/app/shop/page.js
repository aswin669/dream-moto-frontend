import '../dzone.css';
import '../dzone-home.css';
import DzoneHome from '../../components/DzoneHome';
import CollectionPageJsonLd from '@/components/seo/CollectionPageJsonLd';
import { pageMetadata } from '@/lib/seo/metadata';
import { getShopListingForPage } from '@/lib/seo/serverCatalog';

const TITLE = 'Shop D-Zone — Home, Motorcycle & Lifestyle Products';
const DESCRIPTION =
  "Shop D-Zone's everyday home, motorcycle and lifestyle products. Prices are inclusive of all taxes.";

// Must be a literal (Next.js segment config); keep in step with CATALOG_REVALIDATE_SECONDS.
export const revalidate = 300;

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: '/shop' });

/** /shop: the D-Zone home page with the shop open, so the shop has its own address. */
export default async function ShopPage() {
  const products = await getShopListingForPage();
  return (
    <>
      <CollectionPageJsonLd path="/shop" name={TITLE} description={DESCRIPTION} products={products} />
      <DzoneHome startInShop />
    </>
  );
}
