"use client";

import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Approved: "bg-blue-50 text-blue-700 border-blue-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CONFIRMED: "bg-blue-50 text-blue-700 border-blue-200",
  "Awaiting payment": "bg-orange-50 text-orange-700 border-orange-200",
  PROCESSING: "bg-amber-50 text-amber-700 border-amber-200",
  SHIPPED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
  Converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  "On Hold": "bg-orange-50 text-orange-700 border-orange-200",
  Inactive: "bg-gray-100 text-gray-700 border-gray-200",
  Draft: "bg-amber-50 text-amber-700 border-amber-200",
  Archived: "bg-gray-100 text-gray-600 border-gray-200",
  "Not Converted": "bg-gray-100 text-gray-600 border-gray-200",
  Expired: "bg-gray-100 text-gray-600 border-gray-200",
  Suspended: "bg-red-50 text-red-700 border-red-200",
  Reversed: "bg-red-50 text-red-700 border-red-200",
  "Under Review": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Info Requested": "bg-orange-50 text-orange-700 border-orange-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Withdrawn: "bg-gray-100 text-gray-600 border-gray-200",
};

const DOT_STYLES: Record<string, string> = {
  Active: "bg-emerald-500",
  Approved: "bg-blue-500",
  Paid: "bg-emerald-500",
  Completed: "bg-emerald-500",
  CONFIRMED: "bg-blue-500",
  "Awaiting payment": "bg-orange-500",
  PROCESSING: "bg-amber-500",
  SHIPPED: "bg-indigo-500",
  DELIVERED: "bg-emerald-500",
  CANCELLED: "bg-red-500",
  Converted: "bg-emerald-500",
  Pending: "bg-amber-500",
  "On Hold": "bg-orange-500",
  Inactive: "bg-gray-400",
  Draft: "bg-amber-500",
  Archived: "bg-gray-400",
  "Not Converted": "bg-gray-400",
  Expired: "bg-gray-400",
  Suspended: "bg-red-500",
  Reversed: "bg-red-500",
  "Under Review": "bg-indigo-500",
  "Info Requested": "bg-orange-500",
  Rejected: "bg-red-500",
  Withdrawn: "bg-gray-400",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap",
        STATUS_STYLES[status] || "bg-gray-100 text-gray-700 border-gray-200"
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", DOT_STYLES[status] || "bg-gray-400")} />
      {status}
    </span>
  );
}
