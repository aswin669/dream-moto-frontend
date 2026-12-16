"use client";

import React from "react";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Card } from "@/components/admin/ui/primitives";
import type { PageMeta } from "@/lib/adminAffiliateApi";
import { ApiError } from "@/lib/apiError";
import type { CategoryStore } from "@/types/category";

export const STORE_LABELS: Record<CategoryStore, string> = {
  "d-zone": "D-Zone",
  "dream-moto": "Dream Moto",
  "dream-decore": "Decore Dreams",
};

export const storeLabel = (s: CategoryStore | null | undefined) =>
  s ? STORE_LABELS[s] ?? s : "All storefronts";

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return withTime
    ? d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** A readable message from an API error, with a hint for missing access. */
export function errorText(err: unknown, fallback = "Something went wrong"): string {
  if (err instanceof ApiError && err.status === 403) {
    return err.message || "You do not have permission for this.";
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="p-4 flex items-center justify-between gap-3 border-red-200 bg-red-50">
      <div className="flex items-center gap-2 text-sm text-red-700">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        {message}
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      )}
    </Card>
  );
}

export function Pager({ meta, onPage }: { meta: PageMeta; onPage: (page: number) => void }) {
  if (meta.totalPages <= 1) {
    return <p className="text-xs text-[#6B7280]">{meta.total} record{meta.total === 1 ? "" : "s"}</p>;
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-[#6B7280]">
        Page {meta.page} of {meta.totalPages} · {meta.total} records
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="outline" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function Avatar({ name, src, size = 32 }: { name: string; src?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={{ width: size, height: size }}
        className="rounded-full object-cover border border-[#E5E7EB] shrink-0"
      />
    );
  }
  return (
    <span
      style={{ width: size, height: size }}
      className="rounded-full bg-[#111111] text-white text-xs font-semibold inline-flex items-center justify-center shrink-0"
    >
      {initials || "?"}
    </span>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-[#374151]">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#6B7280]">{hint}</span>}
    </label>
  );
}
