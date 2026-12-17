"use client";

import { useEffect, useState } from "react";

import { describeError, StatusPill } from "@/components/partner/PartnerWidgets";
import { partnerApi, type PublicApplicationStatus } from "@/lib/partnerApi";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function PartnerStatusPage() {
  const [number, setNumber] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicApplicationStatus | null>(null);

  useEffect(() => {
    // Prefill from a submission in this tab.
    try {
      const raw = sessionStorage.getItem("dz_partner_submitted");
      if (raw) {
        const saved = JSON.parse(raw) as { number?: string; email?: string };
        setNumber(saved.number ?? "");
        setEmail(saved.email ?? "");
      }
    } catch {
      // ignore
    }
  }, []);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!number.trim() || !email.trim()) {
      setError("Enter your application number and the email you applied with.");
      return;
    }
    setBusy(true);
    try {
      setResult(await partnerApi.status(number.trim().toUpperCase(), email.trim()));
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pp-narrow pp-spaced">
      <div className="pp-page-head">
        <div className="pp-eyebrow">Creator partner programme</div>
        <h1>Check your application</h1>
        <p>Use the application number from your confirmation email.</p>
      </div>
      <form className="pp-card" style={{ marginTop: 20 }} onSubmit={lookup} noValidate>
        <div className="pp-row">
          <div className="pp-field">
            <label htmlFor="number">Application number</label>
            <input id="number" className="pp-input" placeholder="INF-2026-000123" value={number} onChange={(e) => setNumber(e.target.value)} />
          </div>
          <div className="pp-field">
            <label htmlFor="email">Email</label>
            <input id="email" className="pp-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        {error && <div className="pp-alert pp-alert-error" role="alert">{error}</div>}
        <button className="pp-btn" disabled={busy}>{busy ? "Checking…" : "Check status"}</button>
      </form>

      {result && (
        <div className="pp-card" style={{ marginTop: 20 }} aria-live="polite">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <strong style={{ fontFamily: "ui-monospace, monospace" }}>{result.applicationNumber}</strong>
            <StatusPill status={result.status} />
          </div>
          <p style={{ margin: "14px 0 6px" }}>{result.message}</p>
          {result.infoRequestNote && (
            <div className="pp-alert pp-alert-info" style={{ marginTop: 12 }}>
              <strong>What we asked:</strong> {result.infoRequestNote}
              <div style={{ marginTop: 6 }}>Reply with the link in our email. If you can't find it, check your spam folder.</div>
            </div>
          )}
          <p className="pp-muted" style={{ margin: "10px 0 0", fontSize: 13 }}>
            Submitted {fmt(result.submittedAt)} · Last updated {fmt(result.updatedAt)}
          </p>
        </div>
      )}
    </div>
  );
}
