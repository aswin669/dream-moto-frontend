"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, FileText, MessageSquarePlus, PlayCircle, X } from "lucide-react";
import { ApproveDialog, RejectDialog, RequestInfoDialog } from "@/components/admin/affiliate/ApplicationDialogs";
import { Avatar, ErrorBanner, errorText, fmtDate } from "@/components/admin/affiliate/shared";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button, Card, ConfirmDialog, Skeleton, Textarea } from "@/components/admin/ui/primitives";
import { useAdminBrand } from "@/context/AdminBrandContext";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { referralLink } from "@/lib/adminAffiliateApi";
import { adminApplicationsApi } from "@/lib/adminApplicationsApi";
import { formatNumber } from "@/lib/utils";
import { label, OPEN_APPLICATION_STATUSES, type ApplicationDetail } from "@/types/affiliate";

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-[#111111]">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-[#6B7280]">{k}</dt>
      <dd className="text-[#111111] break-words">{children}</dd>
    </div>
  );
}

const Para = ({ text }: { text: string | null }) =>
  text ? <p className="text-sm text-[#374151] whitespace-pre-wrap">{text}</p> : <p className="text-sm text-[#9CA3AF]">—</p>;

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAdminBrand();
  const { notify } = useAffiliateStore();
  const canReview = can("influencers.applications.review");
  const canDecide = can("influencers.applications.decide");

  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "info" | "approve" | "reject" | "review">(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setApp(await adminApplicationsApi.detail(id));
    } catch (err) {
      setError(errorText(err, "Could not load the application."));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function startReview() {
    if (!app) return;
    setBusy(true);
    try {
      setApp(await adminApplicationsApi.startReview(app.id));
      notify("Moved to review; the applicant was emailed");
      setDialog(null);
    } catch (err) {
      notify(errorText(err), "error");
      setDialog(null);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!app || !note.trim()) return;
    setSavingNote(true);
    try {
      setApp(await adminApplicationsApi.addNote(app.id, note.trim()));
      setNote("");
    } catch (err) {
      notify(errorText(err), "error");
    } finally {
      setSavingNote(false);
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorBanner message={error} onRetry={load} />
      </div>
    );
  }
  if (!app) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Skeleton className="h-28" />
        <div className="grid lg:grid-cols-3 gap-5">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  const open = OPEN_APPLICATION_STATUSES.includes(app.status);

  return (
    <div className="space-y-5">
      <BackLink />

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={app.fullName} src={app.profilePhotoUrl} size={56} />
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-semibold text-[#111111]">{app.fullName}</h2>
                <StatusBadge status={label(app.status)} />
              </div>
              <div className="text-xs text-[#6B7280] mt-1">
                <span className="font-mono">{app.applicationNumber}</span> · Submitted {fmtDate(app.createdAt, true)}
                {app.reviewedAt && <> · Decided {fmtDate(app.reviewedAt)} by {app.reviewedByName ?? "an admin"}</>}
              </div>
            </div>
          </div>
          {open && canReview && (
            <div className="flex flex-wrap items-center gap-2">
              {app.status === "PENDING" && (
                <Button variant="outline" onClick={() => setDialog("review")}>
                  <PlayCircle className="w-4 h-4" />
                  Start review
                </Button>
              )}
              <Button variant="outline" onClick={() => setDialog("info")}>
                <MessageSquarePlus className="w-4 h-4" />
                Request info
              </Button>
              {canDecide && (
                <>
                  <Button variant="outline" className="text-red-700" onClick={() => setDialog("reject")}>
                    <X className="w-4 h-4" />
                    Reject
                  </Button>
                  <Button variant="primary" onClick={() => setDialog("approve")}>
                    <Check className="w-4 h-4" />
                    Approve
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {app.status === "INFO_REQUESTED" && (
          <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
            Waiting for the applicant to reply (asked {fmtDate(app.infoRequestedAt)}): “{app.infoRequestNote}”
          </div>
        )}
        {app.status === "REJECTED" && app.rejectionReason && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Rejected: {app.rejectionReason}
          </div>
        )}
        {app.influencer && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              Partner <span className="font-mono font-semibold">{app.influencer.referralCode}</span> ({label(app.influencer.status)}) ·{" "}
              <span className="text-xs">{referralLink(app.influencer.referralCode)}</span>
            </span>
            <Link href={`/admin/influencers/${app.influencer.id}`} className="font-medium underline">Open partner profile</Link>
          </div>
        )}
      </Card>

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Section title="Contact">
            <dl>
              <Row k="Email"><a className="text-[#ED1F24] hover:underline" href={`mailto:${app.email}`}>{app.email}</a></Row>
              <Row k="Phone">{app.phone}</Row>
              <Row k="Location">{app.city}, {app.country}</Row>
              <Row k="Prefers">{label(app.preferredContact)}</Row>
            </dl>
          </Section>

          <Section title={`Channels · ${formatNumber(app.totalFollowers)} total reach`}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#6B7280] border-b border-[#E5E7EB]">
                    <th className="py-2 pr-3 font-medium">Platform</th>
                    <th className="py-2 pr-3 font-medium">Profile</th>
                    <th className="py-2 pr-3 font-medium text-right">Followers</th>
                    <th className="py-2 font-medium text-right">Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {app.socialProfiles.map((p) => (
                    <tr key={p.id} className="border-b border-[#F3F4F6] last:border-0">
                      <td className="py-2 pr-3">{label(p.platform)}</td>
                      <td className="py-2 pr-3">
                        <a href={p.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-[#ED1F24] hover:underline break-all">
                          {p.handle || p.url.replace(/^https?:\/\/(www\.)?/, "")}
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatNumber(p.followers)}</td>
                      <td className="py-2 text-right tabular-nums">{p.engagementRate != null ? `${p.engagementRate}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-2">Numbers are self-reported. Open each profile to check them.</p>
          </Section>

          <Section title="Content & audience">
            <dl>
              <Row k="Categories">{app.contentCategories.join(", ")}</Row>
              <Row k="Audience">{app.audienceCountry}, mostly {app.audienceAgeGroup}</Row>
              <Row k="Interested in">{app.preferredCollabTypes.length ? app.preferredCollabTypes.join(", ") : "—"}</Row>
              <Row k="Portfolio">
                {app.portfolioUrl ? (
                  <a href={app.portfolioUrl} target="_blank" rel="noreferrer noopener" className="text-[#ED1F24] hover:underline break-all">{app.portfolioUrl}</a>
                ) : "—"}
              </Row>
              <Row k="Media kit">
                {app.mediaKitUrl ? (
                  <a href={app.mediaKitUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-[#ED1F24] hover:underline">
                    <FileText className="w-3.5 h-3.5" /> Open PDF
                  </a>
                ) : "—"}
              </Row>
            </dl>
          </Section>

          <Section title="In their words">
            <div className="space-y-4">
              <div><div className="text-xs font-medium text-[#6B7280] mb-1">Introduction</div><Para text={app.introduction} /></div>
              <div><div className="text-xs font-medium text-[#6B7280] mb-1">Why D-ZONE</div><Para text={app.whyCollaborate} /></div>
              <div><div className="text-xs font-medium text-[#6B7280] mb-1">Previous collaborations</div><Para text={app.previousCollaborations} /></div>
              {app.infoResponse && (
                <div className="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] p-3">
                  <div className="text-xs font-medium text-[#6B7280] mb-1">
                    Reply to “{app.infoRequestNote}” · {fmtDate(app.infoRespondedAt, true)}
                  </div>
                  <Para text={app.infoResponse} />
                </div>
              )}
            </div>
          </Section>

          <Section title="Consent">
            <dl>
              <Row k="Terms version">{app.termsVersion}</Row>
              <Row k="Terms accepted">{fmtDate(app.termsAcceptedAt, true)}</Row>
              <Row k="Privacy accepted">{fmtDate(app.privacyAcceptedAt, true)}</Row>
            </dl>
          </Section>
        </div>

        <div className="space-y-5">
          <Section title="Internal notes">
            {canReview && (
              <form onSubmit={addNote} className="space-y-2 mb-4">
                <Textarea rows={3} value={note} maxLength={4000} placeholder="Visible to admins only" onChange={(e) => setNote(e.target.value)} />
                <div className="flex justify-end">
                  <Button size="sm" variant="secondary" type="submit" disabled={savingNote || !note.trim()}>
                    {savingNote ? "Saving..." : "Add note"}
                  </Button>
                </div>
              </form>
            )}
            {app.notes.length === 0 ? (
              <p className="text-sm text-[#9CA3AF]">No notes yet.</p>
            ) : (
              <ul className="space-y-3">
                {app.notes.map((n) => (
                  <li key={n.id} className="text-sm">
                    <p className="text-[#374151] whitespace-pre-wrap">{n.body}</p>
                    <p className="text-[11px] text-[#9CA3AF] mt-0.5">{n.adminName ?? "Admin"} · {fmtDate(n.createdAt, true)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Timeline">
            <ol className="relative border-l border-[#E5E7EB] ml-1.5 space-y-4">
              {app.events.map((ev) => (
                <li key={ev.id} className="pl-4 relative">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#ED1F24]" />
                  <div className="text-sm font-medium text-[#111111]">{label(ev.toStatus)}</div>
                  <div className="text-[11px] text-[#6B7280]">
                    {ev.actor === "APPLICANT" ? "Applicant" : ev.actor === "SYSTEM" ? "System" : ev.adminName ?? "Admin"} · {fmtDate(ev.createdAt, true)}
                  </div>
                  {ev.note && <p className="text-xs text-[#4B5563] mt-1 whitespace-pre-wrap">{ev.note}</p>}
                </li>
              ))}
            </ol>
          </Section>

          {app.related.length > 0 && (
            <Section title="Other applications">
              <ul className="space-y-2">
                {app.related.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/admin/influencers/applications/${r.id}`} className="font-mono text-xs text-[#ED1F24] hover:underline">{r.applicationNumber}</Link>
                    <span className="flex items-center gap-2">
                      <span className="text-[11px] text-[#6B7280]">{fmtDate(r.createdAt)}</span>
                      <StatusBadge status={label(r.status)} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[#9CA3AF] mt-2">Same email or phone number.</p>
            </Section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={dialog === "review"}
        onClose={() => setDialog(null)}
        onConfirm={startReview}
        confirmDisabled={busy}
        title="Start review?"
        description={`${app.fullName} is emailed that their application is being reviewed.`}
        confirmLabel={busy ? "Working..." : "Start review"}
      />
      <RequestInfoDialog open={dialog === "info"} onClose={() => setDialog(null)} app={app} onDone={setApp} />
      <ApproveDialog open={dialog === "approve"} onClose={() => setDialog(null)} app={app} onDone={setApp} />
      <RejectDialog open={dialog === "reject"} onClose={() => setDialog(null)} app={app} onDone={setApp} />
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/admin/influencers/applications" className="inline-flex items-center gap-1.5 text-sm text-[#6B7280] hover:text-[#111111]">
      <ArrowLeft className="w-4 h-4" />
      All applications
    </Link>
  );
}
