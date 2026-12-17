"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { describeError, UploadField, type UploadedFile } from "@/components/partner/PartnerWidgets";
import { partnerApi, type InfoRequest } from "@/lib/partnerApi";

function RespondContent() {
  const token = useSearchParams().get("token") ?? "";
  const [request, setRequest] = useState<InfoRequest | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [response, setResponse] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [mediaKit, setMediaKit] = useState<UploadedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoadError("This link is incomplete. Open the link from our email again.");
      return;
    }
    partnerApi
      .infoRequest(token)
      .then(setRequest)
      .catch((err) => setLoadError(describeError(err).message));
  }, [token]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (response.trim().length < 5) {
      setError("Please write a reply.");
      return;
    }
    if (portfolioUrl.trim() && !/^https?:\/\/\S+\.\S+/.test(portfolioUrl.trim())) {
      setError("Enter the full link, starting with https://");
      return;
    }
    setBusy(true);
    try {
      const res = await partnerApi.respond({
        token,
        response: response.trim(),
        portfolioUrl: portfolioUrl.trim() || null,
        mediaKitUploadId: mediaKit?.uploadId ?? null,
      });
      setDone(res.applicationNumber);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="pp-card pp-center" style={{ marginTop: 40 }}>
        <div className="pp-big-icon" aria-hidden>✓</div>
        <h1 style={{ margin: "0 0 8px", fontSize: 26 }}>Thanks, we've got it</h1>
        <p className="pp-muted">Your reply is attached to application {done} and the team will pick it up from here.</p>
        <a href="/affiliate/status" className="pp-btn" style={{ marginTop: 12 }}>Check status</a>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="pp-card" style={{ marginTop: 40 }}>
        <h1 style={{ margin: "0 0 8px", fontSize: 24 }}>This link can't be used</h1>
        <p className="pp-muted">{loadError} Links work once and expire after 14 days. If you still need to reply, check your status page or contact us.</p>
        <a href="/affiliate/status" className="pp-btn pp-btn-ghost">Check status</a>
      </div>
    );
  }

  if (!request) return <p className="pp-muted" style={{ marginTop: 40 }}>Loading…</p>;

  return (
    <>
      <div className="pp-page-head">
        <div className="pp-eyebrow">Application {request.applicationNumber}</div>
        <h1>Hi {request.firstName}, we need a little more</h1>
        <p>
          Reply below by{" "}
          {new Date(request.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.
        </p>
      </div>
      <div className="pp-alert pp-alert-info" style={{ marginTop: 20, whiteSpace: "pre-wrap" }}>{request.message}</div>
      <form className="pp-card" onSubmit={send} noValidate>
        <div className="pp-field">
          <label htmlFor="response">Your reply</label>
          <textarea id="response" className="pp-textarea" maxLength={3000} value={response} onChange={(e) => setResponse(e.target.value)} />
          <span className="pp-hint">{response.length}/3000</span>
        </div>
        <div className="pp-field">
          <label htmlFor="portfolio">Link to share (optional)</label>
          <input id="portfolio" className="pp-input" type="url" placeholder="https://…" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} />
        </div>
        <div className="pp-field">
          <span className="pp-label">Media kit (optional)</span>
          <UploadField kind="MEDIA_KIT" value={mediaKit} onChange={setMediaKit} />
        </div>
        {error && <div className="pp-alert pp-alert-error" role="alert">{error}</div>}
        <button className="pp-btn" disabled={busy}>{busy ? "Sending…" : "Send reply"}</button>
      </form>
    </>
  );
}

export default function PartnerRespondPage() {
  return (
    <div className="pp-narrow pp-spaced">
      <Suspense fallback={null}>
        <RespondContent />
      </Suspense>
    </div>
  );
}
