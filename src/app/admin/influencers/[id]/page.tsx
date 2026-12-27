"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AddCouponDialog } from "@/components/admin/AddCouponDialog";
import { AddInfluencerDialog } from "@/components/admin/AddInfluencerDialog";
import { Avatar, ErrorBanner, Field, errorText, fmtDate, storeLabel } from "@/components/admin/affiliate/shared";
import { PayoutDialog } from "@/components/admin/PayoutDialog";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, ConfirmDialog, Select, Skeleton, Textarea } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import {
  getInfluencer,
  listCommissions,
  listPayouts,
  referralLink,
  setAffiliateCouponActive,
  setInfluencerStatus,
} from "@/lib/adminAffiliateApi";
import { formatINR, formatNumber } from "@/lib/utils";
import {
  label,
  type Commission,
  type InfluencerDetail,
  type InfluencerStatus,
  type Payout,
} from "@/types/affiliate";

const monthLabel = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

export default function InfluencerProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { notify } = useAffiliateStore();
  const { storeQuery, can } = useAdminBrand();
  const canWrite = can("influencers.write");
  const canPay = can("affiliate.payouts");

  const [inf, setInf] = useState<InfluencerDetail | null>(null);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<InfluencerStatus>("SUSPENDED");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [detail, recent, paid] = await Promise.all([
        getInfluencer(id, storeQuery),
        listCommissions({ influencerId: id, store: storeQuery, limit: 10 }),
        listPayouts({ influencerId: id, limit: 10 }),
      ]);
      setInf(detail);
      setCommissions(recent.data);
      setPayouts(paid.data);
    } catch (err) {
      setError(errorText(err, "Could not load this influencer."));
    }
  }, [id, storeQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text);
    notify(`Copied ${what}`);
  };

  const openStatus = (status: InfluencerStatus) => {
    setNextStatus(status);
    setReason("");
    setStatusOpen(true);
  };

  const confirmStatus = async () => {
    if (!inf) return;
    setBusy(true);
    try {
      await setInfluencerStatus(inf.id, nextStatus, reason.trim() || undefined);
      notify(`${inf.name} is now ${label(nextStatus).toLowerCase()}.`);
      setStatusOpen(false);
      await load();
    } catch (err) {
      notify(errorText(err, "Could not change the status."), "error");
    } finally {
      setBusy(false);
    }
  };

  const toggleCoupon = async (couponId: string, active: boolean) => {
    try {
      await setAffiliateCouponActive(couponId, active);
      await load();
    } catch (err) {
      notify(errorText(err, "Could not update the coupon."), "error");
    }
  };

  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!inf) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  const link = referralLink(inf.referralCode);
  const conversion = inf.stats.clicks > 0 ? ((inf.stats.orders / inf.stats.clicks) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6">
      <Link href="/admin/influencers" className="inline-flex items-center gap-1.5 text-xs text-[#6B7280] hover:text-[#111111]">
        <ArrowLeft className="w-3.5 h-3.5" /> All influencers
      </Link>

      {/* Header */}
      <Card className="p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Avatar name={inf.name} src={inf.avatar} size={56} />
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-[#111111]">{inf.name}</h2>
              <StatusBadge status={label(inf.status)} />
            </div>
            <p className="text-sm text-[#4B5563]">
              {inf.email}
              {inf.phone ? ` · ${inf.phone}` : ""}
            </p>
            <p className="text-xs text-[#6B7280]">
              {[inf.niche, inf.city, inf.country].filter(Boolean).join(" · ") || "—"} · joined {fmtDate(inf.createdAt)}
            </p>
            {inf.status !== "ACTIVE" && inf.statusReason && (
              <p className="text-xs text-red-600">Reason: {inf.statusReason}</p>
            )}
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <span className="font-mono text-xs bg-[#F3F4F6] px-2 py-0.5 rounded border border-[#E5E7EB]">
                {inf.referralCode}
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs text-[#4B5563] hover:text-[#111111] cursor-pointer"
                onClick={() => copy(link, "referral link")}
              >
                <Copy className="w-3.5 h-3.5" /> {link}
              </button>
            </div>
            <p className="text-xs text-[#6B7280]">
              {inf.commissionRate}% commission · {inf.cookieDays}-day link window · counts on every storefront
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="w-4 h-4" /> Edit
            </Button>
          )}
          {canWrite && inf.status === "ACTIVE" && (
            <>
              <Button variant="outline" onClick={() => openStatus("INACTIVE")}>
                Deactivate
              </Button>
              <Button variant="danger" onClick={() => openStatus("SUSPENDED")}>
                <ShieldAlert className="w-4 h-4" /> Suspend
              </Button>
            </>
          )}
          {canWrite && inf.status !== "ACTIVE" && (
            <Button variant="primary" onClick={() => openStatus("ACTIVE")}>
              <ShieldCheck className="w-4 h-4" /> Reactivate
            </Button>
          )}
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Clicks" value={formatNumber(inf.stats.clicks)} icon={ExternalLink} subtitle={`${conversion}% converted`} />
        <StatCard title="Orders · Revenue" value={formatINR(inf.stats.revenue)} icon={Wallet} subtitle={`${inf.stats.orders} orders`} highlight />
        <StatCard
          title="Pending · Approved"
          value={formatINR(inf.stats.pending + inf.stats.approved)}
          icon={Wallet}
          subtitle={`${formatINR(inf.stats.approved)} payable now`}
        />
        <StatCard title="Paid out" value={formatINR(inf.stats.paid)} icon={Wallet} />
      </div>

      {/* Monthly */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-[#111111] mb-4">Last 6 months</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={inf.monthly.map((m) => ({ ...m, label: monthLabel(m.month) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="count" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis yAxisId="money" orientation="right" tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value, name) =>
                  name === "Revenue" || name === "Commission" ? formatINR(Number(value)) : value
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="count" dataKey="clicks" name="Clicks" fill="#D1D5DB" />
              <Bar yAxisId="count" dataKey="orders" name="Orders" fill="#111111" />
              <Bar yAxisId="money" dataKey="revenue" name="Revenue" fill="#ED1F24" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Coupons */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111111]">Coupons</h3>
            {canWrite && (
              <Button size="sm" variant="outline" onClick={() => setCouponOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> New coupon
              </Button>
            )}
          </div>
          {inf.coupons.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No coupons. Orders with an influencer coupon are always credited to them.</p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {inf.coupons.map((c) => (
                <li key={c.id} className="py-2 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs font-semibold">{c.code}</span>
                    <span className="text-xs text-[#6B7280]">
                      {" "}
                      · {c.type === "PERCENTAGE" ? `${c.value}%` : formatINR(c.value)} · {storeLabel(c.store)} · used{" "}
                      {c.usedCount}
                      {c.usageLimit != null ? `/${c.usageLimit}` : ""} · expires {fmtDate(c.expiryDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={c.pausedByInfluencer ? "On Hold" : c.isActive ? "Active" : "Inactive"} />
                    {canWrite && inf.status === "ACTIVE" && (
                      <Button size="sm" variant="ghost" onClick={() => toggleCoupon(c.id, !c.isActive)}>
                        {c.isActive ? "Turn off" : "Turn on"}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Social */}
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#111111]">Social profiles</h3>
          {inf.socialProfiles.length === 0 ? (
            <p className="text-sm text-[#6B7280]">None added.</p>
          ) : (
            <ul className="space-y-2">
              {inf.socialProfiles.map((p) => (
                <li key={p.id ?? p.url} className="flex items-center justify-between gap-3 text-sm">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#ED1F24] break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    {label(p.platform)} {p.handle ? `@${p.handle}` : ""}
                  </a>
                  {p.followers != null && (
                    <span className="text-xs text-[#6B7280] tabular-nums">{formatNumber(p.followers)} followers</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {inf.notes && (
            <div className="pt-2 border-t border-[#E5E7EB]">
              <p className="text-xs font-medium text-[#374151] mb-1">Internal notes</p>
              <p className="text-sm text-[#4B5563] whitespace-pre-wrap">{inf.notes}</p>
            </div>
          )}
        </Card>
      </div>

      {/* Commissions */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#111111]">Recent commissions</h3>
          <div className="flex gap-2">
            {canPay && inf.stats.approved > 0 && (
              <Button size="sm" variant="primary" onClick={() => setPayoutOpen(true)}>
                Pay {formatINR(inf.stats.approved)}
              </Button>
            )}
            <Link href="/admin/influencers/commissions">
              <Button size="sm" variant="outline">All commissions</Button>
            </Link>
          </div>
        </div>
        {commissions.length === 0 ? (
          <p className="p-5 text-sm text-[#6B7280]">No referred orders yet.</p>
        ) : (
          <table className="dz-stack w-full text-sm">
            <tbody className="divide-y divide-[#E5E7EB]">
              {commissions.map((c) => (
                <tr key={c.id}>
                  <td data-label="Order" className="px-5 py-2.5">
                    <div className="font-mono text-xs font-semibold">{c.orderNumber}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      {fmtDate(c.createdAt)} · {storeLabel(c.store)} · {c.source === "COUPON" ? `coupon ${c.couponCode}` : "link"}
                    </div>
                  </td>
                  <td data-label="Order value" className="px-5 py-2.5 text-right tabular-nums">{formatINR(c.baseAmount)}</td>
                  <td data-label="Commission" className="px-5 py-2.5 text-right tabular-nums font-semibold text-[#ED1F24]">{formatINR(c.amount)}</td>
                  <td data-label="Status" className="px-5 py-2.5 text-right">
                    <StatusBadge status={label(c.status)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {/* Payouts */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h3 className="text-sm font-semibold text-[#111111]">Payouts</h3>
        </div>
        {payouts.length === 0 ? (
          <p className="p-5 text-sm text-[#6B7280]">No payouts yet.</p>
        ) : (
          <table className="dz-stack w-full text-sm">
            <tbody className="divide-y divide-[#E5E7EB]">
              {payouts.map((p) => (
                <tr key={p.id}>
                  <td data-label="Reference" className="px-5 py-2.5 font-mono text-xs font-semibold">{p.reference}</td>
                  <td data-label="Paid" className="px-5 py-2.5 text-xs text-[#6B7280]">
                    {fmtDate(p.paidAt ?? p.createdAt)} · {label(p.method)}
                    {p.transactionRef ? ` · ${p.transactionRef}` : ""}
                  </td>
                  <td data-label="Amount" className="px-5 py-2.5 text-right tabular-nums font-semibold">{formatINR(p.amount)}</td>
                  <td data-label="Status" className="px-5 py-2.5 text-right">
                    <StatusBadge status={p.status === "CANCELLED" ? "Reversed" : label(p.status)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <AddInfluencerDialog open={editOpen} onClose={() => setEditOpen(false)} editing={inf} onSaved={() => void load()} />
      <AddCouponDialog open={couponOpen} onClose={() => setCouponOpen(false)} influencer={inf} onSaved={() => void load()} />
      <PayoutDialog open={payoutOpen} onClose={() => setPayoutOpen(false)} influencerId={inf.id} onSaved={() => void load()} />

      <ConfirmDialog
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        onConfirm={confirmStatus}
        title={
          nextStatus === "ACTIVE"
            ? `Reactivate ${inf.name}?`
            : nextStatus === "SUSPENDED"
              ? `Suspend ${inf.name}?`
              : `Deactivate ${inf.name}?`
        }
        description={
          nextStatus === "ACTIVE"
            ? "Referral links start tracking again and coupons paused by the status change are turned back on."
            : "Referral links stop tracking, their coupons are paused, and new orders earn nothing. Existing commissions are kept."
        }
        confirmLabel={nextStatus === "ACTIVE" ? "Reactivate" : nextStatus === "SUSPENDED" ? "Suspend" : "Deactivate"}
        confirmVariant={nextStatus === "ACTIVE" ? "primary" : "danger"}
        confirmDisabled={busy || (nextStatus === "SUSPENDED" && reason.trim().length < 3)}
      >
        {nextStatus !== "ACTIVE" && (
          <div className="space-y-3">
            {nextStatus === "SUSPENDED" ? null : (
              <Field label="Status">
                <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as InfluencerStatus)}>
                  <option value="INACTIVE">Inactive</option>
                  <option value="SUSPENDED">Suspended</option>
                </Select>
              </Field>
            )}
            <Field label={nextStatus === "SUSPENDED" ? "Reason *" : "Reason"}>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
            </Field>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
