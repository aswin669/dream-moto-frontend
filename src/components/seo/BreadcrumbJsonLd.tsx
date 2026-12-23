import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, type BreadcrumbItem } from "@/lib/seo/schema";

export default function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }) {
  if (items.length < 2) return null;
  return <JsonLd id="ld-breadcrumb" data={breadcrumbSchema(items)} />;
}
