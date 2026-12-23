import type { ReactNode } from "react";

import "./affiliate.css";
import { pageMetadata } from "@/lib/seo/metadata";

// Canonical is /affiliate here; each sub-route's layout sets its own.
export const metadata = pageMetadata({
  title: "D-ZONE Creator Partner Programme — Earn with Dream Moto & Decore Dreams",
  description:
    "Apply to the D-ZONE creator partner programme. Share your referral link and coupon, and earn commission on every order from Dream Moto, Decore Dreams and D-ZONE.",
  path: "/affiliate",
  images: [{ url: "/assets/partner-banner.png", alt: "D-ZONE Creator Partners" }],
});

export default function AffiliateLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pp-shell">
      <header className="pp-header">
        <div className="pp-wrap">
          <a href="/affiliate" className="pp-logo" aria-label="D-ZONE Partner Programme">
            <img src="/assets/dzone-logo.png" alt="D-ZONE" />
            <span>Creator Partners</span>
          </a>
          <nav aria-label="Partner programme">
            <a href="/affiliate#how">How it works</a>
            <a href="/affiliate#faq">FAQ</a>
            <a href="/affiliate/status">Check status</a>
            <a href="/affiliate/apply" className="pp-btn pp-btn-sm">Apply now</a>
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="pp-footer">
        <div className="pp-wrap">
          <span>© {new Date().getFullYear()} D-ZONE. Dream Moto · Decore Dreams</span>
          <span>
            <a href="/">D-ZONE home</a>
            <a href="/dream-moto-store/#/privacy">Privacy Policy</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
