"use client";

import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/apiError";
import { partnerApi } from "@/lib/partnerApi";

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
  reset: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("captcha failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/** Cloudflare Turnstile. Calls onToken(null) when the token expires. */
export function Turnstile({ onToken, resetKey }: { onToken: (token: string | null) => void; resetKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const tokenCb = useRef(onToken);
  tokenCb.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !ref.current) return;
    let id: string | null = null;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        id = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (t: string) => tokenCb.current(t),
          "expired-callback": () => tokenCb.current(null),
          "error-callback": () => tokenCb.current(null),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return (
    <div>
      <div ref={ref} />
      {failed && <p className="pp-error">The security check could not load. Check your connection and reload the page.</p>}
    </div>
  );
}

export interface UploadedFile {
  uploadId: string;
  name: string;
  preview?: string | null;
}

/** File picker that uploads straight away and keeps the returned upload ID. */
export function UploadField({
  kind,
  value,
  onChange,
}: {
  kind: "PHOTO" | "MEDIA_KIT";
  value: UploadedFile | null;
  onChange: (v: UploadedFile | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const photo = kind === "PHOTO";
  const maxBytes = photo ? 3 * 1024 * 1024 : 10 * 1024 * 1024;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    const okType = photo ? ["image/jpeg", "image/png", "image/webp"].includes(file.type) : file.type === "application/pdf";
    if (!okType || file.size > maxBytes) {
      setError(photo ? "Use a JPG, PNG or WebP image up to 3 MB." : "Use a PDF up to 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const { uploadId } = await partnerApi.upload(kind, file);
      const preview = photo ? await toDataUrl(file).catch(() => null) : null;
      onChange({ uploadId, name: file.name, preview });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <div className="pp-upload">
        {photo && value?.preview && <img src={value.preview} alt="Your profile photo" />}
        <input
          ref={input}
          type="file"
          hidden
          accept={photo ? "image/jpeg,image/png,image/webp" : "application/pdf"}
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Uploading…" : value ? "Replace file" : photo ? "Upload photo" : "Upload media kit (PDF)"}
        </button>
        {value && (
          <>
            {!photo && <span className="pp-upload-name">{value.name}</span>}
            <button type="button" className="pp-link" onClick={() => onChange(null)}>Remove</button>
          </>
        )}
      </div>
      {error && <p className="pp-error" role="alert">{error}</p>}
    </div>
  );
}

/** Small preview kept in the draft; large images are not stored. */
function toDataUrl(file: File): Promise<string | null> {
  if (file.size > 600 * 1024) return Promise.resolve(URL.createObjectURL(file));
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === "string" ? r.result : null);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function StatusPill({ status }: { status: string }) {
  const text: Record<string, string> = {
    PENDING: "Received",
    UNDER_REVIEW: "Under review",
    INFO_REQUESTED: "Information needed",
    APPROVED: "Approved",
    REJECTED: "Not accepted",
    WITHDRAWN: "Withdrawn",
  };
  return <span className={`pp-status pp-status-${status}`}>{text[status] ?? status}</span>;
}

/** Turns an API error (with zod fieldErrors) into a message and a list. */
export function describeError(err: unknown): { message: string; fields: string[] } {
  if (!(err instanceof ApiError)) return { message: "Something went wrong. Please try again.", fields: [] };
  const fe = (err.details as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors ?? {};
  const fields = Object.entries(fe).flatMap(([k, msgs]) => (msgs ?? []).map((m) => (m.includes(" ") ? m : `${k}: ${m}`)));
  return { message: err.message, fields };
}
