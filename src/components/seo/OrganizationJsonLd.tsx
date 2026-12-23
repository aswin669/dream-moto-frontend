import JsonLd from "@/components/seo/JsonLd";
import { siteGraph } from "@/lib/seo/schema";

/**
 * Organization + WebSite as one @graph. Rendered once, by the root layout;
 * pages refer to these entities by @id rather than repeating them.
 */
export default function OrganizationJsonLd() {
  return <JsonLd id="ld-site" data={siteGraph()} />;
}
