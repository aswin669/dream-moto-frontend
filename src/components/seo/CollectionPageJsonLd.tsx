import JsonLd from "@/components/seo/JsonLd";
import { collectionPageSchema } from "@/lib/seo/schema";
import type { Product } from "@/types/product";

export default function CollectionPageJsonLd(props: {
  path: string;
  name: string;
  description?: string;
  products: Array<Pick<Product, "slug" | "name">>;
}) {
  return <JsonLd id="ld-collection" data={collectionPageSchema(props)} />;
}
