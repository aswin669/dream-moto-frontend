"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function SuccessContent() {
  const number = useSearchParams().get("number");
  return (
    <div className="pp-narrow pp-spaced">
      <div className="pp-card pp-center" style={{ marginTop: 40 }}>
        <div className="pp-big-icon" aria-hidden>✓</div>
        <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>Application received</h1>
        <p className="pp-muted" style={{ margin: 0 }}>Thanks for applying to the D-ZONE creator partner programme.</p>
        {number && (
          <>
            <div className="pp-number">{number}</div>
            <p className="pp-muted" style={{ marginTop: 0, fontSize: 13 }}>Your application number. Keep it to check your status.</p>
          </>
        )}
        <div style={{ textAlign: "left", maxWidth: 460, margin: "24px auto 0" }}>
          <strong>What happens next</strong>
          <ol className="pp-muted" style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>We've emailed you a confirmation.</li>
            <li>Our team reviews your application, usually within 5 working days.</li>
            <li>If we need anything else, we'll email you a link to reply.</li>
            <li>Once approved, you'll get your referral link and code by email.</li>
          </ol>
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 28, flexWrap: "wrap" }}>
          <a href="/affiliate/status" className="pp-btn">Check status</a>
          <a href="/" className="pp-btn pp-btn-ghost">Back to D-ZONE</a>
        </div>
      </div>
    </div>
  );
}

export default function PartnerApplySuccessPage() {
  return (
    <Suspense fallback={null}>
      <SuccessContent />
    </Suspense>
  );
}
