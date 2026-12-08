"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/admin/ui/primitives";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  delta,
  icon: Icon,
  subtitle,
  highlight = false,
}: {
  title: string;
  value: string;
  delta?: number;
  icon: LucideIcon;
  subtitle?: string;
  highlight?: boolean;
}) {
  const isPositive = (delta ?? 0) >= 0;

  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-[#D1D5DB] transition-colors">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#6B7280] tracking-wide">{title}</span>
        <span
          className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
            highlight
              ? "bg-[#ED1F24]/10 border-[#ED1F24]/20 text-[#ED1F24]"
              : "bg-[#F8F9FA] border-[#E5E7EB] text-[#374151]"
          )}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight text-[#111111] tabular-nums">
          {value}
        </div>
        <div className="mt-1.5 flex items-center gap-2 text-xs">
          {typeof delta === "number" && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium tabular-nums",
                isPositive ? "text-emerald-600" : "text-red-600"
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" />
              )}
              {Math.abs(delta).toFixed(1)}%
            </span>
          )}
          <span className="text-[#9CA3AF] truncate">{subtitle || "vs previous period"}</span>
        </div>
      </div>
    </Card>
  );
}
