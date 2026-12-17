"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  describeError,
  TURNSTILE_SITE_KEY,
  Turnstile,
  UploadField,
  type UploadedFile,
} from "@/components/partner/PartnerWidgets";
import { partnerApi, type ApplicationInput, type PartnerProgram } from "@/lib/partnerApi";
import type { SocialPlatform } from "@/types/affiliate";

const DRAFT_KEY = "dz_partner_draft_v1";

const PLATFORMS: Array<{ value: SocialPlatform; label: string; placeholder: string }> = [
  { value: "INSTAGRAM", label: "Instagram", placeholder: "https://instagram.com/yourname" },
  { value: "YOUTUBE", label: "YouTube", placeholder: "https://youtube.com/@yourchannel" },
  { value: "FACEBOOK", label: "Facebook", placeholder: "https://facebook.com/yourpage" },
  { value: "TIKTOK", label: "TikTok", placeholder: "https://tiktok.com/@yourname" },
  { value: "X", label: "X (Twitter)", placeholder: "https://x.com/yourname" },
  { value: "WEBSITE", label: "Website / blog", placeholder: "https://yourblog.com" },
  { value: "OTHER", label: "Other", placeholder: "https://…" },
];
const HOSTS: Partial<Record<SocialPlatform, RegExp>> = {
  INSTAGRAM: /(^|\.)instagram\.com$/,
  YOUTUBE: /(^|\.)(youtube\.com|youtu\.be)$/,
  FACEBOOK: /(^|\.)(facebook\.com|fb\.com)$/,
  TIKTOK: /(^|\.)tiktok\.com$/,
  X: /(^|\.)(x\.com|twitter\.com)$/,
};
const CATEGORIES = ["Motorcycles", "Riding gear", "Travel", "Automotive", "Home décor", "Lifestyle", "Fashion", "Tech", "DIY", "Family", "Fitness", "Food"];
const COLLAB_TYPES = ["Product reviews", "Reels / shorts", "Long-form videos", "Unboxing", "Giveaways", "Blog posts", "Stories", "Live streams"];
const AGE_GROUPS = ["13-17", "18-24", "25-34", "35-44", "45+", "Mixed"];
const STEP_NAMES = ["About you", "Your channels", "Audience", "Your work", "Review"];

interface SocialRow {
  platform: SocialPlatform;
  url: string;
  handle: string;
  followers: string;
  engagementRate: string;
}

interface Draft {
  step: number;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  photo: UploadedFile | null;
  socials: SocialRow[];
  categories: string[];
  audienceCountry: string;
  audienceAgeGroup: string;
  introduction: string;
  whyCollaborate: string;
  previousCollaborations: string;
  portfolioUrl: string;
  mediaKit: UploadedFile | null;
  collabTypes: string[];
  preferredContact: "EMAIL" | "PHONE" | "WHATSAPP";
}

const emptySocial = (): SocialRow => ({ platform: "INSTAGRAM", url: "", handle: "", followers: "", engagementRate: "" });
const EMPTY: Draft = {
  step: 0,
  fullName: "",
  email: "",
  phone: "",
  country: "India",
  city: "",
  photo: null,
  socials: [emptySocial()],
  categories: [],
  audienceCountry: "India",
  audienceAgeGroup: "18-24",
  introduction: "",
  whyCollaborate: "",
  previousCollaborations: "",
  portfolioUrl: "",
  mediaKit: null,
  collabTypes: [],
  preferredContact: "EMAIL",
};

type Errors = Record<string, string>;
const isUrl = (v: string) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v.trim());
const host = (v: string) => {
  try {
    return new URL(v.trim()).hostname.toLowerCase();
  } catch {
    return "";
  }
};
const fmtNum = (n: number) => n.toLocaleString("en-IN");

function validate(step: number, d: Draft): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (d.fullName.trim().length < 2) e.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = "Enter a valid email address.";
    if (!/^[+\d][\d\s()-]{6,}$/.test(d.phone.trim())) e.phone = "Enter a valid phone number with country code.";
    if (d.country.trim().length < 2) e.country = "Enter your country.";
    if (d.city.trim().length < 2) e.city = "Enter your city.";
  }
  if (step === 1) {
    const seen = new Set<string>();
    d.socials.forEach((s, i) => {
      const re = HOSTS[s.platform];
      if (!isUrl(s.url)) e[`url${i}`] = "Enter the full link, starting with https://";
      else if (re && !re.test(host(s.url))) e[`url${i}`] = `This doesn't look like a ${PLATFORMS.find((p) => p.value === s.platform)?.label} link.`;
      const key = host(s.url).replace(/^(www\.|m\.)/, "") + (() => { try { return new URL(s.url).pathname.replace(/\/+$/, "").toLowerCase(); } catch { return ""; } })();
      if (s.url && seen.has(key)) e[`url${i}`] = "This profile is already listed.";
      seen.add(key);
      const f = Number(s.followers);
      if (s.followers === "" || !Number.isInteger(f) || f < 0) e[`followers${i}`] = "Enter a whole number.";
      if (s.engagementRate !== "") {
        const r = Number(s.engagementRate);
        if (!Number.isFinite(r) || r < 0 || r > 100) e[`engagement${i}`] = "0 to 100.";
      }
    });
  }
  if (step === 2) {
    if (d.categories.length === 0) e.categories = "Pick at least one category.";
    if (d.audienceCountry.trim().length < 2) e.audienceCountry = "Where is most of your audience?";
  }
  if (step === 3) {
    if (d.introduction.trim().length < 30) e.introduction = "Tell us a bit more (at least 30 characters).";
    if (d.whyCollaborate.trim().length < 30) e.whyCollaborate = "Tell us a bit more (at least 30 characters).";
    if (d.portfolioUrl.trim() && !isUrl(d.portfolioUrl)) e.portfolioUrl = "Enter the full link, starting with https://";
  }
  return e;
}

export default function PartnerApplyPage() {
  const router = useRouter();
  const [d, setD] = useState<Draft>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [program, setProgram] = useState<PartnerProgram | null>(null);
  const [programError, setProgramError] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{ message: string; fields: string[] } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) };
        if (saved.photo?.preview?.startsWith("blob:")) saved.photo = { ...saved.photo, preview: null };
        setD(saved);
      }
    } catch {
      // ignore a broken draft
    }
    setLoaded(true);
    partnerApi.program().then(setProgram).catch(() => setProgramError(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      // storage full (large photo preview): keep going without a draft
    }
  }, [d, loaded]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const setSocial = (i: number, patch: Partial<SocialRow>) =>
    setD((p) => ({ ...p, socials: p.socials.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const toggle = (k: "categories" | "collabTypes", v: string) =>
    setD((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v].slice(0, 10) }));

  const totalFollowers = useMemo(
    () => d.socials.reduce((sum, s) => sum + (Number.isFinite(Number(s.followers)) ? Number(s.followers) : 0), 0),
    [d.socials],
  );

  const goto = (step: number) => {
    set("step", step);
    setErrors({});
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const next = () => {
    const e = validate(d.step, d);
    setErrors(e);
    if (Object.keys(e).length === 0) goto(d.step + 1);
  };

  const captchaNeeded = Boolean(program?.captchaRequired);
  const captchaMissingKey = captchaNeeded && !TURNSTILE_SITE_KEY;

  async function submit() {
    for (let s = 0; s < 4; s += 1) {
      const e = validate(s, d);
      if (Object.keys(e).length) {
        goto(s);
        setErrors(e);
        return;
      }
    }
    if (!program) return;
    if (!acceptTerms || !acceptPrivacy) {
      setSubmitError({ message: "Please accept the programme terms and the privacy policy.", fields: [] });
      return;
    }
    if (captchaNeeded && !captcha) {
      setSubmitError({ message: "Please complete the security check.", fields: [] });
      return;
    }
    const input: ApplicationInput = {
      fullName: d.fullName.trim(),
      email: d.email.trim(),
      phone: d.phone.trim(),
      country: d.country.trim(),
      city: d.city.trim(),
      profilePhotoUploadId: d.photo?.uploadId ?? null,
      socialProfiles: d.socials.map((s) => ({
        platform: s.platform,
        url: s.url.trim(),
        handle: s.handle.trim() || null,
        followers: Number(s.followers),
        engagementRate: s.engagementRate === "" ? null : Number(s.engagementRate),
      })),
      contentCategories: d.categories,
      audienceCountry: d.audienceCountry.trim(),
      audienceAgeGroup: d.audienceAgeGroup,
      introduction: d.introduction.trim(),
      whyCollaborate: d.whyCollaborate.trim(),
      previousCollaborations: d.previousCollaborations.trim() || null,
      portfolioUrl: d.portfolioUrl.trim() || null,
      mediaKitUploadId: d.mediaKit?.uploadId ?? null,
      preferredCollabTypes: d.collabTypes,
      preferredContact: d.preferredContact,
      acceptTerms: true,
      acceptPrivacy: true,
      termsVersion: program.termsVersion,
      captchaToken: captcha,
    };
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await partnerApi.apply(input);
      sessionStorage.removeItem(DRAFT_KEY);
      sessionStorage.setItem("dz_partner_submitted", JSON.stringify({ number: res.applicationNumber, email: input.email }));
      router.push(`/affiliate/apply/success?number=${encodeURIComponent(res.applicationNumber)}`);
    } catch (err) {
      const info = describeError(err);
      if (/expired/i.test(info.message)) {
        // An upload was too old or already used: ask for it again.
        setD((p) => ({ ...p, photo: null, mediaKit: null }));
      }
      if (/terms have changed/i.test(info.message)) {
        partnerApi.program().then(setProgram).catch(() => {});
        setAcceptTerms(false);
      }
      setSubmitError(info);
      setCaptcha(null);
      setCaptchaReset((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name: keyof Draft & string, label: string, opts: { type?: string; placeholder?: string; hint?: string; autoComplete?: string } = {}) => (
    <div className="pp-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        className="pp-input"
        type={opts.type ?? "text"}
        placeholder={opts.placeholder}
        autoComplete={opts.autoComplete}
        value={d[name] as string}
        aria-invalid={Boolean(errors[name])}
        onChange={(e) => set(name, e.target.value as never)}
      />
      {opts.hint && !errors[name] && <span className="pp-hint">{opts.hint}</span>}
      {errors[name] && <span className="pp-error">{errors[name]}</span>}
    </div>
  );

  const area = (name: "introduction" | "whyCollaborate" | "previousCollaborations", label: string, hint: string) => (
    <div className="pp-field">
      <label htmlFor={name}>{label}</label>
      <textarea
        id={name}
        className="pp-textarea"
        maxLength={2000}
        value={d[name]}
        aria-invalid={Boolean(errors[name])}
        onChange={(e) => set(name, e.target.value)}
      />
      {errors[name] ? <span className="pp-error">{errors[name]}</span> : <span className="pp-hint">{hint} ({d[name].length}/2000)</span>}
    </div>
  );

  if (!loaded) return null;

  return (
    <div className="pp-narrow pp-spaced" ref={top}>
      <div className="pp-page-head">
        <div className="pp-eyebrow">Creator partner application</div>
        <h1>{STEP_NAMES[d.step]}</h1>
        <p>Step {d.step + 1} of {STEP_NAMES.length}. Your answers are kept in this tab until you submit.</p>
      </div>

      <ol className="pp-steps" aria-label="Progress">
        {STEP_NAMES.map((name, i) => (
          <li key={name} data-state={i < d.step ? "done" : i === d.step ? "current" : "todo"}>
            <div className="pp-bar" />
            <span>{name}</span>
          </li>
        ))}
      </ol>

      {programError && (
        <div className="pp-alert pp-alert-error">We couldn't load the programme details. Check your connection and reload the page.</div>
      )}

      <div className="pp-card">
        {d.step === 0 && (
          <>
            {field("fullName", "Full name", { autoComplete: "name" })}
            {field("email", "Email", { type: "email", autoComplete: "email", hint: "We send your application number and decision here." })}
            {field("phone", "Phone / WhatsApp", { type: "tel", autoComplete: "tel", placeholder: "+91 98765 43210" })}
            <div className="pp-row">
              {field("country", "Country", { autoComplete: "country-name" })}
              {field("city", "City", { autoComplete: "address-level2" })}
            </div>
            <div className="pp-field">
              <span className="pp-label">Profile photo (optional)</span>
              <UploadField kind="PHOTO" value={d.photo} onChange={(v) => set("photo", v)} />
            </div>
          </>
        )}

        {d.step === 1 && (
          <>
            <p className="pp-muted" style={{ marginTop: 0 }}>Add each channel you create on. Follower numbers should match what's on the profile.</p>
            {d.socials.map((s, i) => {
              const meta = PLATFORMS.find((p) => p.value === s.platform)!;
              return (
                <div className="pp-social" key={i}>
                  <div className="pp-social-head">
                    <span>Channel {i + 1}</span>
                    {d.socials.length > 1 && (
                      <button type="button" className="pp-link" onClick={() => set("socials", d.socials.filter((_, j) => j !== i))}>Remove</button>
                    )}
                  </div>
                  <div className="pp-row">
                    <div className="pp-field">
                      <label htmlFor={`platform${i}`}>Platform</label>
                      <select id={`platform${i}`} className="pp-select" value={s.platform} onChange={(e) => setSocial(i, { platform: e.target.value as SocialPlatform })}>
                        {PLATFORMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                    </div>
                    <div className="pp-field">
                      <label htmlFor={`handle${i}`}>Handle (optional)</label>
                      <input id={`handle${i}`} className="pp-input" placeholder="@yourname" value={s.handle} onChange={(e) => setSocial(i, { handle: e.target.value })} />
                    </div>
                  </div>
                  <div className="pp-field">
                    <label htmlFor={`url${i}`}>Profile link</label>
                    <input id={`url${i}`} className="pp-input" type="url" placeholder={meta.placeholder} value={s.url} aria-invalid={Boolean(errors[`url${i}`])} onChange={(e) => setSocial(i, { url: e.target.value })} />
                    {errors[`url${i}`] && <span className="pp-error">{errors[`url${i}`]}</span>}
                  </div>
                  <div className="pp-row">
                    <div className="pp-field">
                      <label htmlFor={`followers${i}`}>{s.platform === "YOUTUBE" ? "Subscribers" : s.platform === "WEBSITE" ? "Monthly visitors" : "Followers"}</label>
                      <input id={`followers${i}`} className="pp-input" inputMode="numeric" value={s.followers} aria-invalid={Boolean(errors[`followers${i}`])} onChange={(e) => setSocial(i, { followers: e.target.value.replace(/[^\d]/g, "") })} />
                      {errors[`followers${i}`] && <span className="pp-error">{errors[`followers${i}`]}</span>}
                    </div>
                    <div className="pp-field">
                      <label htmlFor={`engagement${i}`}>Engagement rate % (optional)</label>
                      <input id={`engagement${i}`} className="pp-input" inputMode="decimal" placeholder="e.g. 3.5" value={s.engagementRate} aria-invalid={Boolean(errors[`engagement${i}`])} onChange={(e) => setSocial(i, { engagementRate: e.target.value.replace(/[^\d.]/g, "") })} />
                      {errors[`engagement${i}`] && <span className="pp-error">{errors[`engagement${i}`]}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
            {d.socials.length < 10 && (
              <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm" onClick={() => set("socials", [...d.socials, emptySocial()])}>+ Add another channel</button>
            )}
            <p className="pp-muted" style={{ marginBottom: 0 }}>Total reach: <strong>{fmtNum(totalFollowers)}</strong></p>
          </>
        )}

        {d.step === 2 && (
          <>
            <div className="pp-field">
              <span className="pp-label">What do you create content about?</span>
              <div className="pp-chips">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" className="pp-chip" aria-pressed={d.categories.includes(c)} onClick={() => toggle("categories", c)}>{c}</button>
                ))}
              </div>
              {errors.categories ? <span className="pp-error">{errors.categories}</span> : <span className="pp-hint">Pick all that apply. The first one you pick is treated as your main niche.</span>}
            </div>
            <div className="pp-row">
              {field("audienceCountry", "Where is most of your audience?")}
              <div className="pp-field">
                <label htmlFor="audienceAgeGroup">Main age group</label>
                <select id="audienceAgeGroup" className="pp-select" value={d.audienceAgeGroup} onChange={(e) => set("audienceAgeGroup", e.target.value)}>
                  {AGE_GROUPS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            </div>
          </>
        )}

        {d.step === 3 && (
          <>
            {area("introduction", "Introduce yourself", "Who you are and what your content is like")}
            {area("whyCollaborate", "Why do you want to work with D-ZONE?", "Which products fit your audience, and how you'd feature them")}
            {area("previousCollaborations", "Previous brand collaborations (optional)", "Brands you've worked with and what you made")}
            {field("portfolioUrl", "Portfolio or best piece of content (optional)", { type: "url", placeholder: "https://…" })}
            <div className="pp-field">
              <span className="pp-label">Media kit (optional)</span>
              <UploadField kind="MEDIA_KIT" value={d.mediaKit} onChange={(v) => set("mediaKit", v)} />
            </div>
            <div className="pp-field">
              <span className="pp-label">Collaborations you're interested in (optional)</span>
              <div className="pp-chips">
                {COLLAB_TYPES.map((c) => (
                  <button key={c} type="button" className="pp-chip" aria-pressed={d.collabTypes.includes(c)} onClick={() => toggle("collabTypes", c)}>{c}</button>
                ))}
              </div>
            </div>
            <div className="pp-field">
              <label htmlFor="preferredContact">How should we contact you?</label>
              <select id="preferredContact" className="pp-select" value={d.preferredContact} onChange={(e) => set("preferredContact", e.target.value as Draft["preferredContact"])}>
                <option value="EMAIL">Email</option>
                <option value="PHONE">Phone call</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
            </div>
          </>
        )}

        {d.step === 4 && (
          <div className="pp-review">
            <h3>About you <button type="button" className="pp-link" onClick={() => goto(0)}>Edit</button></h3>
            <dl>
              <dt>Name</dt><dd>{d.fullName}</dd>
              <dt>Email</dt><dd>{d.email}</dd>
              <dt>Phone</dt><dd>{d.phone}</dd>
              <dt>Location</dt><dd>{d.city}, {d.country}</dd>
              <dt>Photo</dt><dd>{d.photo ? "Uploaded" : "None"}</dd>
            </dl>
            <h3>Channels <button type="button" className="pp-link" onClick={() => goto(1)}>Edit</button></h3>
            <dl>
              {d.socials.map((s, i) => (
                <div key={i} style={{ display: "contents" }}>
                  <dt>{PLATFORMS.find((p) => p.value === s.platform)?.label}</dt>
                  <dd>{s.url} · {fmtNum(Number(s.followers) || 0)}{s.engagementRate ? ` · ${s.engagementRate}% engagement` : ""}</dd>
                </div>
              ))}
            </dl>
            <h3>Audience <button type="button" className="pp-link" onClick={() => goto(2)}>Edit</button></h3>
            <dl>
              <dt>Categories</dt><dd>{d.categories.join(", ")}</dd>
              <dt>Audience</dt><dd>{d.audienceCountry}, mostly {d.audienceAgeGroup}</dd>
            </dl>
            <h3>Your work <button type="button" className="pp-link" onClick={() => goto(3)}>Edit</button></h3>
            <dl>
              <dt>Introduction</dt><dd>{d.introduction}</dd>
              <dt>Why D-ZONE</dt><dd>{d.whyCollaborate}</dd>
              {d.previousCollaborations && (<><dt>Past collaborations</dt><dd>{d.previousCollaborations}</dd></>)}
              {d.portfolioUrl && (<><dt>Portfolio</dt><dd>{d.portfolioUrl}</dd></>)}
              <dt>Media kit</dt><dd>{d.mediaKit ? d.mediaKit.name : "None"}</dd>
              {d.collabTypes.length > 0 && (<><dt>Interested in</dt><dd>{d.collabTypes.join(", ")}</dd></>)}
              <dt>Contact by</dt><dd>{d.preferredContact === "EMAIL" ? "Email" : d.preferredContact === "PHONE" ? "Phone call" : "WhatsApp"}</dd>
            </dl>

            <div style={{ borderTop: "1px solid var(--pp-line)", paddingTop: 18, marginTop: 8 }}>
              <label className="pp-check">
                <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                <span>
                  I accept the{" "}
                  {program?.termsUrl ? <a href={program.termsUrl} target="_blank" rel="noreferrer">partner programme terms</a> : "partner programme terms"}
                  {program ? ` (version ${program.termsVersion})` : ""}, including the {program?.commissionRate ?? 10}% commission and {program?.cookieDays ?? 30}-day referral window.
                </span>
              </label>
              <label className="pp-check">
                <input type="checkbox" checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} />
                <span>
                  I agree that D-ZONE may store and review the details above as described in the{" "}
                  <a href={program?.privacyUrl ?? "/dream-moto-store/#/privacy"} target="_blank" rel="noreferrer">privacy policy</a>.
                </span>
              </label>
              {captchaNeeded && <Turnstile onToken={setCaptcha} resetKey={captchaReset} />}
              {captchaMissingKey && (
                <div className="pp-alert pp-alert-error">Applications are temporarily unavailable. Please try again later.</div>
              )}
            </div>
          </div>
        )}

        {submitError && (
          <div className="pp-alert pp-alert-error" role="alert" style={{ marginTop: 16 }}>
            {submitError.message}
            {submitError.fields.length > 0 && <ul>{submitError.fields.map((f) => <li key={f}>{f}</li>)}</ul>}
          </div>
        )}

        <div className="pp-actions">
          {d.step > 0 ? (
            <button type="button" className="pp-btn pp-btn-ghost" onClick={() => goto(d.step - 1)}>Back</button>
          ) : (
            <a href="/affiliate" className="pp-btn pp-btn-ghost">Cancel</a>
          )}
          {d.step < 4 ? (
            <button type="button" className="pp-btn" onClick={next}>Continue</button>
          ) : (
            <button
              type="button"
              className="pp-btn"
              disabled={submitting || !program || captchaMissingKey || !acceptTerms || !acceptPrivacy || (captchaNeeded && !captcha)}
              onClick={submit}
            >
              {submitting ? "Submitting…" : "Submit application"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
