"use client";

import { useEffect, useState } from "react";

import { partnerApi, type PartnerProgram } from "@/lib/partnerApi";

const STEPS = [
  { title: "Apply", body: "Tell us about you, your channels and your audience. It takes about five minutes." },
  { title: "Get reviewed", body: "Our partnerships team reviews every application, usually within 5 working days." },
  { title: "Share your link", body: "Once approved you get a referral link and can get a coupon code for your audience." },
  { title: "Earn commission", body: "Earn on every delivered order your link or code brings in, paid out to UPI or bank." },
];

const BRANDS = [
  { logo: "/assets/dream-moto-logo.png", name: "Dream Moto", body: "Riding gear, helmets and accessories for bikers." },
  { logo: "/assets/dream-decore-logo.png", name: "Decore Dreams", body: "Home décor and lifestyle products." },
  { logo: "/assets/dzone-logo.png", name: "D-ZONE", body: "Everyday products across all our brands." },
];

export default function PartnerLandingPage() {
  const [program, setProgram] = useState<PartnerProgram | null>(null);

  useEffect(() => {
    partnerApi.program().then(setProgram).catch(() => setProgram(null));
  }, []);

  const rate = program ? `${program.commissionRate}%` : "Up to 10%";
  const referralWindow = program ? `${program.cookieDays} days` : "30 days";

  const faqs = [
    {
      q: "Who can apply?",
      a: "Creators on Instagram, YouTube, Facebook, TikTok, X or their own website whose audience cares about motorcycles, travel, home or lifestyle. There is no minimum follower count; we look at fit and engagement.",
    },
    {
      q: "How much do I earn?",
      a: `${rate} of the order value (after discounts, before shipping) on every order placed through your link or coupon. Some partners get a custom rate.`,
    },
    {
      q: "How long does a referral last?",
      a: `When someone opens your link, orders they place on any of our stores in the next ${referralWindow} count for you. Your coupon code always counts, and it wins if a shopper uses one partner's link and another partner's code.`,
    },
    {
      q: "When is commission paid?",
      a: "Commission is confirmed once the order is delivered and the return window has passed. Cancelled or refunded orders don't earn commission. Payouts go to your UPI ID or bank account.",
    },
    {
      q: "How do I check my application?",
      a: "Use the application number from your confirmation email on the status page. We also email you whenever the status changes.",
    },
  ];

  return (
    <>
      <section className="pp-hero">
        <div className="pp-wrap">
          <div className="pp-eyebrow">D-ZONE Creator Partner Programme</div>
          <h1>Turn your audience into income with Dream Moto and Decore Dreams.</h1>
          <p>
            Recommend products you actually use. Earn commission on every order your link or coupon brings in, across
            all three of our stores.
          </p>
          <div className="pp-hero-actions">
            <a href="/affiliate/apply" className="pp-btn">Apply now</a>
            <a href="/affiliate/status" className="pp-btn pp-btn-light">Check application status</a>
          </div>
          <div className="pp-hero-stats">
            <div><strong>{rate}</strong><span>commission per order</span></div>
            <div><strong>{referralWindow}</strong><span>referral window</span></div>
            <div><strong>3 stores</strong><span>one link, every storefront</span></div>
          </div>
        </div>
      </section>

      <section className="pp-section" id="how">
        <div className="pp-wrap">
          <div className="pp-eyebrow">How it works</div>
          <h2>From application to first payout</h2>
          <p className="pp-lead">One application covers every D-ZONE store. Approved partners get their link and code by email.</p>
          <div className="pp-grid-4">
            {STEPS.map((s, i) => (
              <div className="pp-tile" key={s.title}>
                <div className="pp-step-no">{i + 1}</div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pp-section pp-section-alt">
        <div className="pp-wrap">
          <div className="pp-eyebrow">What you promote</div>
          <h2>Brands your audience already wants</h2>
          <p className="pp-lead">Your referral link works on every store, so you earn whichever one your audience buys from.</p>
          <div className="pp-grid-3">
            {BRANDS.map((b) => (
              <div className="pp-tile pp-brand-tile" key={b.name}>
                <img src={b.logo} alt={b.name} />
                <h3>{b.name}</h3>
                <p>{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pp-section">
        <div className="pp-wrap">
          <div className="pp-eyebrow">What partners get</div>
          <h2>Built for creators</h2>
          <div className="pp-grid-3" style={{ marginTop: 28 }}>
            <div className="pp-tile"><h3>Your own coupon code</h3><p>A discount your audience can use, tracked to you even without the link.</p></div>
            <div className="pp-tile"><h3>Clear tracking</h3><p>Every order is attributed to a link or a code, and you see what you earned.</p></div>
            <div className="pp-tile"><h3>Real partnership</h3><p>Product seeding, reviews and campaigns for partners who are a good fit.</p></div>
          </div>
        </div>
      </section>

      <section className="pp-section pp-section-alt" id="faq">
        <div className="pp-narrow pp-faq">
          <div className="pp-eyebrow">FAQ</div>
          <h2>Questions creators ask</h2>
          {faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="pp-section">
        <div className="pp-wrap">
          <div className="pp-cta">
            <div>
              <h2>Ready to partner with us?</h2>
              <p>Applications are reviewed by a person, not a bot. We reply to everyone.</p>
            </div>
            <a href="/affiliate/apply" className="pp-btn pp-btn-light">Start your application</a>
          </div>
        </div>
      </section>
    </>
  );
}
