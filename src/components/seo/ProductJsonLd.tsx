import JsonLd from "@/components/seo/JsonLd";
import type { ProductReview } from "@/lib/reviewsApi";
import { productSchema } from "@/lib/seo/schema";
import type { Product } from "@/types/product";

/** Product + Offer + ratings for a product page. Pass the same reviews the page renders. */
export default function ProductJsonLd({
  product,
  reviews,
}: {
  product: Product;
  reviews: ProductReview[] | null;
}) {
  return <JsonLd id="ld-product" data={productSchema(product, reviews)} />;
}
