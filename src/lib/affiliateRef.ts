import { API_BASE_URL } from "@/lib/adminAuth";
import type { CategoryStore } from "@/types/category";

/**
 * Referral capture for the D-Zone storefront. The Dream Moto and Decore
 * bundles (public/moto, public/decore) do the same with the same storage
 * keys, so a ?ref link opened on any storefront counts at every checkout on
 * this site until it expires. The latest referral link wins.
 */

const REF_KEY = "dz_ref";
const VISITOR_KEY = "dz_vid";

export interface StoredReferral {
  code: string;
  clickId: string;
  expiresAt: number;
}

function visitorId(): string {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

function refFromUrl(): string | null {
  const fromSearch = new URLSearchParams(window.location.search).get("ref");
  if (fromSearch) return fromSearch;
  const hashQuery = window.location.hash.split("?")[1];
  return hashQuery ? new URLSearchParams(hashQuery).get("ref") : null;
}

/** Records the visit when the URL has ?ref=CODE, then removes it from the address bar. */
export async function captureReferral(store: CategoryStore): Promise<void> {
  if (typeof window === "undefined") return;
  const code = refFromUrl()?.trim();
  if (!code || code.length > 40) return;

  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("ref");
    window.history.replaceState(window.history.state, "", url.toString());
  } catch {
    // keep the URL as it is
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/affiliate/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        store,
        visitorId: visitorId(),
        landingPath: window.location.pathname,
        referrer: document.referrer || null,
      }),
    });
    if (res.status !== 200) return; // unknown or inactive code
    const json = (await res.json()) as {
      data?: { clickId: string; code: string; cookieDays: number };
    };
    if (!json.data) return;
    const stored: StoredReferral = {
      code: json.data.code,
      clickId: json.data.clickId,
      expiresAt: Date.now() + json.data.cookieDays * 86_400_000,
    };
    localStorage.setItem(REF_KEY, JSON.stringify(stored));
  } catch {
    // tracking must never break the storefront
  }
}

/** The referral to send with checkout, if one is still valid. */
export function getReferral(): { code: string; clickId: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const ref = JSON.parse(raw) as StoredReferral;
    if (!ref.code || !ref.clickId || ref.expiresAt < Date.now()) {
      localStorage.removeItem(REF_KEY);
      return null;
    }
    return { code: ref.code, clickId: ref.clickId };
  } catch {
    return null;
  }
}
