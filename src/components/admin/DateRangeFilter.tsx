"use client";

import { Calendar } from "lucide-react";
import type { DateRangePreset, DateRangeValue } from "@/types/affiliate";
import { cn } from "@/lib/utils";

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "90d", label: "90 Days" },
  { id: "custom", label: "Custom" },
];

export function DateRangeFilter({
  value,
  onChange,
  compact = false,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center bg-white border border-[#E5E7EB] rounded-lg p-0.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() =>
              onChange({
                preset: p.id,
                from: value.from || new Date(Date.now() - 30 * 86400000).toLocaleDateString("en-CA"),
                to: value.to || new Date().toLocaleDateString("en-CA"),
              })
            }
            className={cn(
              "px-2.5 py-1 text-xs font-medium whitespace-nowrap rounded-md transition cursor-pointer",
              value.preset === p.id
                ? "bg-[#111111] text-white"
                : "text-[#6B7280] hover:text-[#111111]"
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === "custom" && (
        <div className="flex w-full flex-col gap-2 sm:inline-flex sm:w-auto sm:flex-row sm:items-center sm:gap-1.5 bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 sm:py-1 text-xs">
          <Calendar className="hidden sm:block w-3.5 h-3.5 text-[#6B7280]" />
          <label className="flex items-center justify-between gap-3">
            <span className="sm:hidden text-[#6B7280]">From</span>
            <input
              type="date"
              value={value.from || "2026-11-08"}
              onChange={(e) => onChange({ ...value, from: e.target.value })}
              className="text-xs text-[#111111] focus:outline-none"
            />
          </label>
          <span className="hidden sm:inline text-[#9CA3AF]">–</span>
          <label className="flex items-center justify-between gap-3">
            <span className="sm:hidden text-[#6B7280]">To</span>
            <input
              type="date"
              value={value.to || "2026-12-08"}
              onChange={(e) => onChange({ ...value, to: e.target.value })}
              className="text-xs text-[#111111] focus:outline-none"
            />
          </label>
        </div>
      )}
    </div>
  );
}
