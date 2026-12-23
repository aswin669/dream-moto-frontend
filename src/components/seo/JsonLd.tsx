import type { JsonLdObject } from "@/lib/seo/schema";

/**
 * JSON with every character that could end the <script> element or break
 * JavaScript parsing escaped, so product text like "</script>" stays inert.
 */
export function serializeJsonLd(data: JsonLdObject): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** One server-rendered <script type="application/ld+json"> block. */
export default function JsonLd({ data, id }: { data: JsonLdObject; id?: string }) {
  return (
    <script
      type="application/ld+json"
      id={id}
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
