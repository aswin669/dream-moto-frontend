"use client";

import React, { useEffect, useState } from "react";
import { Field, errorText } from "@/components/admin/affiliate/shared";
import { Button, Dialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { adminApplicationsApi, type ApproveApplicationInput } from "@/lib/adminApplicationsApi";
import type { AffiliateProgramConfig, ApplicationDetail } from "@/types/affiliate";
import type { CategoryStore } from "@/types/category";

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{message}</p>;
}

function Actions({ onClose, busy, submitLabel, variant = "primary", disabled }: {
  onClose: () => void;
  busy: boolean;
  submitLabel: string;
  variant?: "primary" | "danger";
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-2.5 pt-2">
      <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
      <Button type="submit" variant={variant} disabled={busy || disabled}>{busy ? "Saving..." : submitLabel}</Button>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function RequestInfoDialog({ open, onClose, app, onDone }: {
  open: boolean;
  onClose: () => void;
  app: ApplicationDetail;
  onDone: (d: ApplicationDetail) => void;
}) {
  const { notify } = useAffiliateStore();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMessage("");
      setError(null);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 10) return setError("Write at least 10 characters so the applicant knows what to send.");
    setBusy(true);
    setError(null);
    try {
      onDone(await adminApplicationsApi.requestInfo(app.id, message.trim()));
      notify(`Information requested from ${app.fullName}`);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Request more information" description={`${app.fullName} gets an email with a one-time link to reply (valid 14 days).`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="What do you need?" hint="The applicant sees this text exactly as written.">
          <Textarea rows={5} value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Please share screenshots of your Instagram insights for the last 30 days." />
        </Field>
        {app.status === "INFO_REQUESTED" && (
          <p className="text-xs text-amber-700">An earlier request is still open; its link stops working when you send this one.</p>
        )}
        <FormError message={error} />
        <Actions onClose={onClose} busy={busy} submitLabel="Send request" />
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

export function RejectDialog({ open, onClose, app, onDone }: {
  open: boolean;
  onClose: () => void;
  app: ApplicationDetail;
  onDone: (d: ApplicationDetail) => void;
}) {
  const { notify } = useAffiliateStore();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 10) return setError("Give a reason of at least 10 characters.");
    setBusy(true);
    setError(null);
    try {
      onDone(await adminApplicationsApi.reject(app.id, reason.trim()));
      notify(`${app.applicationNumber} rejected`);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Reject application" description="The reason is included in the email to the applicant. Keep it polite and specific.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Reason">
          <Textarea rows={5} value={reason} maxLength={2000} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Most of your audience is outside the regions we deliver to." />
        </Field>
        <FormError message={error} />
        <Actions onClose={onClose} busy={busy} submitLabel="Reject" variant="danger" />
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

const defaultExpiry = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

const suggestCode = (name: string) =>
  name
    .split(/\s+/)[0]
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12) + "10";

export function ApproveDialog({ open, onClose, app, onDone }: {
  open: boolean;
  onClose: () => void;
  app: ApplicationDetail;
  onDone: (d: ApplicationDetail) => void;
}) {
  const { notify } = useAffiliateStore();
  const [config, setConfig] = useState<AffiliateProgramConfig | null>(null);
  const [referralCode, setReferralCode] = useState("");
  const [rate, setRate] = useState("");
  const [cookieDays, setCookieDays] = useState("");
  const [note, setNote] = useState("");
  const [withCoupon, setWithCoupon] = useState(true);
  const [coupon, setCoupon] = useState({ code: "", type: "PERCENTAGE", value: "10", store: "", expiryDate: defaultExpiry(), usageLimit: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setReferralCode("");
    setNote("");
    setWithCoupon(true);
    setCoupon({ code: suggestCode(app.fullName), type: "PERCENTAGE", value: "10", store: "", expiryDate: defaultExpiry(), usageLimit: "" });
    adminApplicationsApi
      .program()
      .then((c) => {
        setConfig(c);
        setRate(String(c.defaultCommissionRate));
        setCookieDays(String(c.cookieDays));
      })
      .catch(() => {
        setRate("10");
        setCookieDays("30");
      });
  }, [open, app.fullName]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = Number(rate);
    const days = Number(cookieDays);
    if (!Number.isFinite(r) || r < 0 || r > 100) return setError("Commission rate must be between 0 and 100.");
    if (!Number.isInteger(days) || days < 1 || days > 365) return setError("Referral window must be 1 to 365 days.");
    if (referralCode && !/^[A-Za-z0-9-]{3,24}$/.test(referralCode)) return setError("Referral code: 3–24 letters, digits or dashes.");
    const input: ApproveApplicationInput = {
      referralCode: referralCode.trim() || null,
      commissionRate: r,
      cookieDays: days,
      note: note.trim() || null,
      coupon: null,
    };
    if (withCoupon) {
      const value = Number(coupon.value);
      if (!/^[A-Za-z0-9-]{3,30}$/.test(coupon.code)) return setError("Coupon code: 3–30 letters, digits or dashes.");
      if (!(value > 0) || (coupon.type === "PERCENTAGE" && value > 100)) return setError("Enter a valid coupon value.");
      input.coupon = {
        code: coupon.code.trim(),
        type: coupon.type as "PERCENTAGE" | "FIXED",
        value,
        store: (coupon.store || null) as CategoryStore | null,
        expiryDate: coupon.expiryDate,
        usageLimit: coupon.usageLimit ? Number(coupon.usageLimit) : null,
      };
    }
    setBusy(true);
    setError(null);
    try {
      const d = await adminApplicationsApi.approve(app.id, input);
      onDone(d);
      notify(`${app.fullName} approved${d.influencer ? ` · code ${d.influencer.referralCode}` : ""}`);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Approve application" description="Creates (or reactivates) the partner and emails their referral link." maxWidth="max-w-xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Referral code" hint="Blank = generated from the name">
            <Input value={referralCode} maxLength={24} placeholder="DZ-..." onChange={(e) => setReferralCode(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Commission %" hint={config ? `Default ${config.defaultCommissionRate}%` : undefined}>
            <Input type="number" min={0} max={100} step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
          <Field label="Referral window (days)" hint={config ? `Default ${config.cookieDays}` : undefined}>
            <Input type="number" min={1} max={365} value={cookieDays} onChange={(e) => setCookieDays(e.target.value)} />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-[#111111]">
          <input type="checkbox" checked={withCoupon} onChange={(e) => setWithCoupon(e.target.checked)} className="accent-[#ED1F24]" />
          Create a coupon code for their audience
        </label>
        {withCoupon && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#E5E7EB] p-3 bg-[#FAFAFA]">
            <Field label="Code">
              <Input value={coupon.code} maxLength={30} onChange={(e) => setCoupon({ ...coupon, code: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Type">
              <Select value={coupon.type} onChange={(e) => setCoupon({ ...coupon, type: e.target.value })}>
                <option value="PERCENTAGE">Percent off</option>
                <option value="FIXED">Amount off (₹)</option>
              </Select>
            </Field>
            <Field label="Value">
              <Input type="number" min={1} value={coupon.value} onChange={(e) => setCoupon({ ...coupon, value: e.target.value })} />
            </Field>
            <Field label="Storefront">
              <Select value={coupon.store} onChange={(e) => setCoupon({ ...coupon, store: e.target.value })}>
                <option value="">All storefronts</option>
                <option value="dream-moto">Dream Moto</option>
                <option value="dream-decore">Decore Dreams</option>
                <option value="d-zone">D-Zone</option>
              </Select>
            </Field>
            <Field label="Expires">
              <Input type="date" value={coupon.expiryDate} onChange={(e) => setCoupon({ ...coupon, expiryDate: e.target.value })} />
            </Field>
            <Field label="Usage limit" hint="Blank = unlimited">
              <Input type="number" min={1} value={coupon.usageLimit} onChange={(e) => setCoupon({ ...coupon, usageLimit: e.target.value })} />
            </Field>
          </div>
        )}

        <Field label="Internal note (optional)" hint="Saved on the timeline; not sent to the applicant.">
          <Textarea rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Actions onClose={onClose} busy={busy} submitLabel="Approve partner" />
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

export function ProgramSettingsDialog({ open, onClose, canEdit }: { open: boolean; onClose: () => void; canEdit: boolean }) {
  const { notify } = useAffiliateStore();
  const [c, setC] = useState<AffiliateProgramConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setC(null);
    adminApplicationsApi.program().then(setC).catch((err) => setError(errorText(err)));
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!c) return;
    setBusy(true);
    setError(null);
    try {
      setC(
        await adminApplicationsApi.updateProgram({
          ...c,
          termsUrl: c.termsUrl?.trim() || null,
          privacyUrl: c.privacyUrl?.trim() || null,
        })
      );
      notify("Programme settings saved");
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const dup = (k: keyof AffiliateProgramConfig["duplicateCheck"], v: boolean | number) =>
    c && setC({ ...c, duplicateCheck: { ...c.duplicateCheck, [k]: v } });

  return (
    <Dialog open={open} onClose={onClose} title="Partner programme settings" description="Shown on the public partner page and used as defaults when approving." maxWidth="max-w-xl">
      {!c ? (
        error ? <FormError message={error} /> : <p className="text-sm text-[#6B7280]">Loading...</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={!canEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Default commission %">
                <Input type="number" min={0} max={100} step="0.5" value={c.defaultCommissionRate} onChange={(e) => setC({ ...c, defaultCommissionRate: Number(e.target.value) })} />
              </Field>
              <Field label="Referral window (days)">
                <Input type="number" min={1} max={365} value={c.cookieDays} onChange={(e) => setC({ ...c, cookieDays: Number(e.target.value) })} />
              </Field>
              <Field label="Terms version" hint="Change it when the terms change; open forms must reload.">
                <Input value={c.termsVersion} maxLength={40} onChange={(e) => setC({ ...c, termsVersion: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Terms URL">
                <Input type="url" value={c.termsUrl ?? ""} placeholder="https://..." onChange={(e) => setC({ ...c, termsUrl: e.target.value })} />
              </Field>
              <Field label="Privacy policy URL">
                <Input type="url" value={c.privacyUrl ?? ""} placeholder="https://..." onChange={(e) => setC({ ...c, privacyUrl: e.target.value })} />
              </Field>
            </div>
            <div className="rounded-lg border border-[#E5E7EB] p-3 space-y-2">
              <div className="text-xs font-semibold text-[#374151]">Duplicate checks on new applications</div>
              {([
                ["byEmail", "Same email has an open application"],
                ["byPhone", "Same phone number has an open application"],
                ["bySocialUrl", "Same social profile link has an open application"],
                ["blockIfActiveInfluencer", "Email already belongs to an active partner"],
              ] as const).map(([k, text]) => (
                <label key={k} className="flex items-center gap-2 text-sm text-[#374151]">
                  <input type="checkbox" className="accent-[#ED1F24]" checked={c.duplicateCheck[k]} onChange={(e) => dup(k, e.target.checked)} />
                  Block if: {text}
                </label>
              ))}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 text-sm text-[#374151] pt-1">
                After a rejection, the same email can apply again after
                <Input type="number" min={0} max={3650} className="w-20" value={c.duplicateCheck.reapplyAfterRejectionDays} onChange={(e) => dup("reapplyAfterRejectionDays", Number(e.target.value))} />
                days
              </div>
            </div>
          </fieldset>
          <FormError message={error} />
          {canEdit ? (
            <Actions onClose={onClose} busy={busy} submitLabel="Save settings" />
          ) : (
            <p className="text-xs text-[#6B7280]">You need the “Manage influencers” permission to change these.</p>
          )}
        </form>
      )}
    </Dialog>
  );
}
