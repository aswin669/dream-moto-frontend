import { DZONE_INFO } from "@/data/dzoneInfo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Privacy Policy — D-ZONE",
  description: "How D-ZONE collects and uses your information.",
  path: "/affiliate/privacy",
});

export default function PartnerPrivacyPage() {
  const { title, blocks } = DZONE_INFO.privacy;
  return (
    <section className="pp-section">
      <div className="pp-narrow">
        <div className="pp-page-head">
          <h1>{title}</h1>
        </div>
        {blocks.map(([heading, text]) => (
          <div key={text} style={{ marginTop: 24 }}>
            {heading && <h2 style={{ fontSize: 18, margin: "0 0 6px" }}>{heading}</h2>}
            <p style={{ margin: 0, lineHeight: 1.7 }}>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
