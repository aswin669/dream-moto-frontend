"use client";

import React, { useEffect, useState } from "react";
import { Field, errorText } from "@/components/admin/affiliate/shared";
import { Button, Dialog, Input, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { createInfluencer, updateInfluencer, type InfluencerInput } from "@/lib/adminAffiliateApi";
import type { Influencer, SocialPlatform, SocialProfile } from "@/types/affiliate";

interface FormState {
  name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  niche: string;
  referralCode: string;
  commissionRate: string;
  cookieDays: string;
  instagramUrl: string;
  instagramFollowers: string;
  youtubeUrl: string;
  youtubeFollowers: string;
  notes: string;
}

const EMPTY: FormState = {
  name: "",
  email: "",
  phone: "",
  city: "",
  country: "India",
  niche: "",
  referralCode: "",
  commissionRate: "10",
  cookieDays: "30",
  instagramUrl: "",
  instagramFollowers: "",
  youtubeUrl: "",
  youtubeFollowers: "",
  notes: "",
};

const profileOf = (inf: Influencer, platform: SocialPlatform) =>
  inf.socialProfiles.find((p) => p.platform === platform);

function fromInfluencer(inf: Influencer): FormState {
  const ig = profileOf(inf, "INSTAGRAM");
  const yt = profileOf(inf, "YOUTUBE");
  return {
    name: inf.name,
    email: inf.email,
    phone: inf.phone ?? "",
    city: inf.city ?? "",
    country: inf.country ?? "",
    niche: inf.niche ?? "",
    referralCode: inf.referralCode,
    commissionRate: String(inf.commissionRate),
    cookieDays: String(inf.cookieDays),
    instagramUrl: ig?.url ?? "",
    instagramFollowers: ig?.followers != null ? String(ig.followers) : "",
    youtubeUrl: yt?.url ?? "",
    youtubeFollowers: yt?.followers != null ? String(yt.followers) : "",
    notes: inf.notes ?? "",
  };
}

/** Instagram and YouTube are edited here; other platforms on the record are kept. */
function buildProfiles(form: FormState, existing: SocialProfile[]): SocialProfile[] {
  const others = existing.filter((p) => p.platform !== "INSTAGRAM" && p.platform !== "YOUTUBE");
  const out: SocialProfile[] = others.map(({ platform, url, handle, followers }) => ({
    platform,
    url,
    handle,
    followers,
  }));
  const add = (platform: SocialPlatform, url: string, followers: string) => {
    if (!url.trim()) return;
    out.push({
      platform,
      url: url.trim(),
      handle: null,
      followers: followers.trim() ? Math.max(0, Math.round(Number(followers))) : null,
    });
  };
  add("INSTAGRAM", form.instagramUrl, form.instagramFollowers);
  add("YOUTUBE", form.youtubeUrl, form.youtubeFollowers);
  return out;
}

export function AddInfluencerDialog({
  open,
  onClose,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing: Influencer | null;
  onSaved?: (influencer: Influencer) => void;
}) {
  const { notify } = useAffiliateStore();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(editing ? fromInfluencer(editing) : EMPTY);
    setError(null);
  }, [open, editing]);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const codeChanged = Boolean(editing && form.referralCode.trim().toUpperCase() !== editing.referralCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const rate = Number(form.commissionRate);
    const cookieDays = Number(form.cookieDays);
    if (!form.name.trim() || !form.email.trim()) return setError("Name and email are required.");
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return setError("Commission rate must be 0–100%.");
    if (!Number.isInteger(cookieDays) || cookieDays < 1 || cookieDays > 365)
      return setError("Attribution window must be 1–365 days.");

    const body: InfluencerInput = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      city: form.city.trim() || null,
      country: form.country.trim() || null,
      niche: form.niche.trim() || null,
      notes: form.notes.trim() || null,
      commissionRate: rate,
      cookieDays,
      socialProfiles: buildProfiles(form, editing?.socialProfiles ?? []),
    };

    setSaving(true);
    try {
      let saved: Influencer;
      if (editing) {
        const { referralCode: _unused, ...rest } = body;
        saved = await updateInfluencer(editing.id, {
          ...rest,
          ...(codeChanged ? { referralCode: form.referralCode.trim() } : {}),
        });
        notify(`${saved.name} updated.`);
      } else {
        saved = await createInfluencer({ ...body, referralCode: form.referralCode.trim() || null });
        notify(`${saved.name} added with code ${saved.referralCode}.`);
      }
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(errorText(err, "Could not save the influencer."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : "Add Influencer"}
      description="Commission is earned on referred orders from every storefront: subtotal after discount, shipping excluded."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Full name *">
            <Input value={form.name} onChange={set("name")} maxLength={120} required />
          </Field>
          <Field label="Email *">
            <Input type="email" value={form.email} onChange={set("email")} maxLength={200} required />
          </Field>
          <Field label="Phone">
            <Input value={form.phone} onChange={set("phone")} maxLength={30} />
          </Field>
          <Field label="Niche">
            <Input value={form.niche} onChange={set("niche")} maxLength={100} placeholder="Moto vlogs, home decor…" />
          </Field>
          <Field label="City">
            <Input value={form.city} onChange={set("city")} maxLength={100} />
          </Field>
          <Field label="Country">
            <Input value={form.country} onChange={set("country")} maxLength={100} />
          </Field>
          <Field
            label="Referral code"
            hint={
              editing
                ? codeChanged
                  ? "Links already shared with the old code will stop working."
                  : "Used in ?ref= links."
                : "Leave blank to generate one from the name (DZ-NAME)."
            }
          >
            <Input
              value={form.referralCode}
              onChange={set("referralCode")}
              maxLength={24}
              className="font-mono uppercase"
              placeholder="DZ-AARAV"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Commission %">
              <Input type="number" min={0} max={100} step="0.01" value={form.commissionRate} onChange={set("commissionRate")} />
            </Field>
            <Field label="Window (days)" hint="Link attribution">
              <Input type="number" min={1} max={365} value={form.cookieDays} onChange={set("cookieDays")} />
            </Field>
          </div>
          <Field label="Instagram URL">
            <Input value={form.instagramUrl} onChange={set("instagramUrl")} placeholder="https://instagram.com/…" />
          </Field>
          <Field label="Instagram followers">
            <Input type="number" min={0} value={form.instagramFollowers} onChange={set("instagramFollowers")} />
          </Field>
          <Field label="YouTube URL">
            <Input value={form.youtubeUrl} onChange={set("youtubeUrl")} placeholder="https://youtube.com/@…" />
          </Field>
          <Field label="YouTube subscribers">
            <Input type="number" min={0} value={form.youtubeFollowers} onChange={set("youtubeFollowers")} />
          </Field>
        </div>
        <Field label="Internal notes">
          <Textarea value={form.notes} onChange={set("notes")} rows={3} maxLength={2000} />
        </Field>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add influencer"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
