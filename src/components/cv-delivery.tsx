import type { CvReview } from "@prisma/client";
import { Check, ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cvMessages, fill } from "@/lib/cv/i18n";
import { currentRebuild, rebuildText, templateOf } from "@/lib/cv/rebuild";
import { REBUILD } from "@/lib/cv/constants";
import { MAX_DETAIL_ROUNDS, customerSeesDelivery, extraOf } from "@/lib/cv/extra";
import { absoluteUrl } from "@/lib/site";
import { prisma } from "@/lib/prisma";
import { CopyTextButton, RecheckButton } from "@/components/cv-delivery-forms";
import { CvEditWizard } from "@/components/cv-edit-wizard";
import { CvDetailsForm } from "@/components/cv-details-form";
import { CvGuidedEditor, type GuidedRole } from "@/components/cv-guided-editor";
import { CvTemplatePicker } from "@/components/cv-template-picker";
import { CvWizardCompare } from "@/components/cv-wizard-compare";
import { cleanPicks, matchRole, wizardParts } from "@/lib/cv/wizard-doc";
import { CvJobTypePicker } from "@/components/cv-jobtype-picker";
import { countsFor, getSnapshot } from "@/lib/cv/market/snapshot";
import { parseWizard } from "@/lib/cv/wizard";
import { ReportModules } from "@/components/cv-modules";
import { JobCard } from "@/components/job-card";
import { toCardData } from "@/lib/job-collections";
import { parsePrefs } from "@/lib/cv/prefs";
import { sojiMatches } from "@/lib/cv/match";
import { matchReasonText } from "@/lib/cv/target";

const DAY = 86_400_000;
const nowMs = () => Date.now();
const card = "rounded-2xl border border-surface-border bg-surface p-5 sm:p-6";
const LINK = "inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold";

/** Status page for a paid request: preparing, delivered, refunded or failed. */
/** The private result link, shown on the page itself so the person does not depend on an email arriving. */
function SaveLink({ row, locale }: { row: CvReview; locale: string }) {
  const d = cvMessages(row.reportLocale).cv.paid.delivery;
  const url = absoluteUrl(locale === "en" ? `/cv-review/r/${row.token}` : `/${locale}/cv-review/r/${row.token}`);
  return (
    <section className={card} aria-labelledby="save-link-title">
      <h2 id="save-link-title" className="font-semibold text-text">{d.saveLinkTitle}</h2>
      <p className="mt-1 text-sm text-text-muted">{d.saveLinkBody}</p>
      <p className="mt-2 break-all text-xs text-text-muted">{url}</p>
      <div className="mt-3">
        <CopyTextButton text={url} label={d.copyLink} done={d.linkCopied} />
      </div>
    </section>
  );
}

export async function PaidStatus({ row, locale, justPaid }: { row: CvReview; locale: string; justPaid: boolean }) {
  const m = cvMessages(row.reportLocale);
  const s = m.cv.paid.status;
  const snap = row.tier === 2 ? await getSnapshot() : null;
  const when = row.paidAt ? new Intl.DateTimeFormat(row.reportLocale, { dateStyle: "medium", timeStyle: "short" }).format(row.paidAt) : "";
  const wrap = (children: React.ReactNode) => <div className="mx-auto max-w-3xl space-y-6">{children}</div>;
  const del = (
    <p className="text-center">
      <Link href={`/cv-review/delete/${row.token}`} className="inline-flex min-h-11 items-center text-sm text-text-muted underline hover:text-text">
        {m.cv.result.deleteNow}
      </Link>
    </p>
  );

  if (customerSeesDelivery(row)) return <DeliveryView row={row} locale={locale} />;
  if (row.status === "REFUNDED") {
    return wrap(
      <>
        <div className={`${card} text-center`}>
          <h1 className="font-display text-2xl font-semibold text-text">{s.refundedTitle}</h1>
          <p className="mt-3 text-text-muted">{s.refundedBody}</p>
        </div>
        {del}
      </>,
    );
  }
  if (row.status === "FAILED") {
    return wrap(
      <>
        <div className={`${card} text-center`}>
          <h1 className="font-display text-2xl font-semibold text-text">{s.failedTitle}</h1>
          <p className="mt-3 text-text-muted">{s.failedBody}</p>
        </div>
        {del}
      </>,
    );
  }
  return wrap(
    <>
      <div className={`${card} text-center`}>
        {justPaid && <p role="status" className="mb-3 text-sm font-medium text-accent-strong">{s.thanksBack}</p>}
        <h1 className="font-display text-2xl font-semibold text-text">{s.preparingTitle}</h1>
        <p className="mt-3 text-text-muted">{fill(s.preparingBody, { when })}</p>
      </div>
      {wizardParts(row) && <WizardReady row={row} />}
      {row.tier === 2 && wizardParts(row) && !parseWizard(row.wizard).jobTypesChosen && (
        <CvJobTypePicker token={row.token} initial={parseWizard(row.wizard).jobTypes} counts={(() => { const pr = parsePrefs(row.prefs as Record<string, unknown> | null); return countsFor(snap, (pr?.countries ?? []).filter((c) => c !== "WW"), !!pr?.countries.includes("WW")); })()} labels={{ ...m.cv.flow.jobtype }} />
      )}
      <ProgressSteps status={row.status} labels={s.progress} />
      <SaveLink row={row} locale={locale} />
      <p className="text-center text-xs text-text-muted">{m.cv.disclosure}</p>
      {del}
    </>,
  );
}

/** The CV built in the guided flow, ready from the moment of payment: it does not wait for the review. */
function WizardReady({ row }: { row: CvReview }) {
  const d = cvMessages(row.reportLocale).cv.paid.wizard;
  const base = `/api/cv/wizard-pdf/${row.token}`;
  return (
    <section className={card} aria-labelledby="wizard-ready-title">
      <h2 id="wizard-ready-title" className="font-semibold text-text">{d.readyTitle}</h2>
      <p className="mt-1 text-sm text-text-muted">{d.readyBody}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a href={`${base}?v=mine`} className={`${LINK} bg-accent-button text-white hover:opacity-90`}>{d.download}</a>
        <a href={`${base}?v=mine&inline=1`} target="_blank" rel="noreferrer" className={`${LINK} border border-line text-text hover:bg-white/[0.04]`}>{d.preview}</a>
      </div>
    </section>
  );
}

/** The real state of the request, from its status: what is done, what is running and what is waiting. Never an animation. */
function ProgressSteps({ status, labels }: { status: string; labels: Record<string, string> }) {
  const analysis = status === "QUEUED_PAID" ? "waiting" : status === "ANALYZING_PAID" ? "doing" : "done";
  const review = status === "REVIEW_PENDING_PAID" ? "doing" : status === "QUEUED_PAID" || status === "ANALYZING_PAID" ? "pending" : "done";
  const steps: [string, "done" | "doing" | "waiting" | "pending", string?][] = [
    ["paid", "done"],
    ["rules", "done"],
    ["analysis", analysis],
    ["review", review, status === "REVIEW_PENDING_PAID" ? "review_wait" : undefined],
    ["delivery", "pending"],
  ];
  return (
    <section className={card} aria-labelledby="progress-title">
      <h2 id="progress-title" className="font-semibold text-text">{labels.title}</h2>
      <ol className="mt-3 space-y-2">
        {steps.map(([id, state, text]) => (
          <li key={id} className="flex items-center gap-3 text-sm">
            <span aria-hidden className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${state === "done" ? "bg-accent-button text-white" : state === "doing" ? "bg-accent-soft text-accent-strong" : "bg-white/[0.08] text-text-muted"}`}>
              {state === "done" ? "✓" : state === "doing" ? "…" : "·"}
            </span>
            <span className={state === "pending" ? "text-text-muted" : "text-text"}>{labels[id]}</span>
            <span className="ml-auto text-xs text-text-muted">{labels[text ?? state]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const maskEmail = (e: string) => e.replace(/^(.).*(@.*)$/, "$1***$2");

/** The rebuilt CV as the customer will receive it: the same text the PDF carries, readable on the page. */
function CvPreview({ cur, title, hint }: { cur: NonNullable<ReturnType<typeof currentRebuild>>; title: string; hint: string }) {
  const { doc, contact } = cur;
  const reach = [contact.email, contact.phone, contact.location].filter(Boolean).join("  |  ");
  return (
    <section aria-labelledby="preview-title" className="min-w-0">
      <h2 id="preview-title" className="font-semibold text-text">{title}</h2>
      <div lang="en" tabIndex={0} className="mt-3 max-h-[30rem] overflow-y-auto rounded-2xl bg-white p-5 text-[13px] leading-relaxed text-neutral-800 shadow-lg focus-visible:outline-2 focus-visible:outline-accent sm:p-7">
        {contact.name && <p className="text-xl font-bold text-neutral-900">{contact.name}</p>}
        {reach && <p className="text-neutral-600">{reach}</p>}
        {doc.headline && <p className="mt-2 font-semibold text-neutral-900">{doc.headline}</p>}
        {doc.summary && (
          <>
            <h3 className="mt-4 border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide text-neutral-900">Summary</h3>
            <p className="mt-1">{doc.summary}</p>
          </>
        )}
        {doc.experience.length > 0 && <h3 className="mt-4 border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide text-neutral-900">Experience</h3>}
        {doc.experience.map((e, i) => (
          <div key={i} className="mt-2">
            <p className="font-semibold text-neutral-900">{e.title}, {e.company} <span className="font-normal text-neutral-600">({e.start} - {e.end})</span></p>
            <ul className="mt-1 list-disc space-y-1 pl-5">{e.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
          </div>
        ))}
        {doc.education.length > 0 && (
          <>
            <h3 className="mt-4 border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide text-neutral-900">Education</h3>
            {doc.education.map((e, i) => <p key={i} className="mt-1">{e.degree}, {e.institution}{e.year ? ` (${e.year})` : ""}</p>)}
          </>
        )}
        {doc.skills.length > 0 && (
          <>
            <h3 className="mt-4 border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide text-neutral-900">Skills</h3>
            <p className="mt-1">{doc.skills.join(", ")}</p>
          </>
        )}
        {doc.languages.length > 0 && (
          <>
            <h3 className="mt-4 border-b border-neutral-300 pb-0.5 text-xs font-bold uppercase tracking-wide text-neutral-900">Languages</h3>
            <p className="mt-1">{doc.languages.map((l) => `${l.language} (${l.level})`).join(", ")}</p>
          </>
        )}
        {doc.links.length > 0 && <p className="mt-4 text-neutral-600">{doc.links.join("  |  ")}</p>}
      </div>
      <p className="mt-2 text-xs text-text-muted">{hint}</p>
    </section>
  );
}

/** Details sent after this delivery (not before it): a re-run replaces deliveredAt, so earlier rounds do not count as waiting. */
const extraSubmittedRecently = (at: string | undefined, deliveredAt: Date | null) => !!at && !!deliveredAt && new Date(at).getTime() > deliveredAt.getTime();

/** Delivered CV Rebuild: payment confirmation, the CV itself, what changed, jobs, re-check and the report (closed). */
export function DeliveryView({ row, locale }: { row: CvReview; locale: string }) {
  const m = cvMessages(row.reportLocale);
  const d = m.cv.paid.delivery;
  const cur = currentRebuild(row);
  if (!cur || !row.deliveredAt) return null;
  const { analysis: a, doc, contact } = cur;
  const extra = extraOf(row.fills);
  const waiting = extraSubmittedRecently(extra.submittedAt, row.deliveredAt);
  // Per-bullet choices: the proposal is the analysis' own bullet, the original comes from the rewrite it was made from. Only offered while the edited
  // document still has the same bullets as the proposal, so a position always means the same sentence.
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const similar = (x: string, y: string) => {
    const a = new Set(norm(x).split(" ")), b = norm(y).split(" ");
    return b.length > 0 && b.filter((w) => a.has(w)).length / Math.max(a.size, b.length) >= 0.85;
  };
  const sameShape = doc.experience.length === a.improvedCv.experience.length && doc.experience.every((e, i) => e.bullets.length === a.improvedCv.experience[i].bullets.length);
  const guidedRoles: GuidedRole[] = sameShape
    ? doc.experience.map((e, i) => ({
        title: e.title,
        company: e.company,
        items: e.bullets.map((cur, j) => {
          const proposed = a.improvedCv.experience[i].bullets[j];
          return { key: `${i}.${j}`, current: cur, proposed, original: a.rewrites.find((w) => similar(w.afterEnglish, proposed))?.before ?? null };
        }),
      }))
    : [];
  const fmt = (dt: Date) => new Intl.DateTimeFormat(row.reportLocale, { day: "numeric", month: "long" }).format(dt);
  const windowEnds = new Date(row.deliveredAt.getTime() + REBUILD.regenDays * DAY);
  const inWindow = nowMs() < windowEnds.getTime();
  const canEdit = inWindow && row.regenCount < REBUILD.maxRegens;
  const before = row.score ?? 0;
  const refundEnds = row.paidAt ? new Date(row.paidAt.getTime() + 14 * DAY) : null;
  const refundOpen = !!refundEnds && nowMs() <= refundEnds.getTime() && !row.refundedAt;
  const amount = row.amountCents != null ? new Intl.NumberFormat(row.reportLocale, { style: "currency", currency: (row.currency ?? "eur").toUpperCase(), maximumFractionDigits: 2 }).format(row.amountCents / 100) : "";
  const changes = a.rewrites.filter((w) => w.before.trim() !== w.afterEnglish.trim()).slice(0, 5);
  const editLabels = {
    open: m.cv.paid.edit.open,
    title: m.cv.paid.edit.title,
    intro: m.cv.paid.edit.intro,
    steps: [m.cv.paid.edit.s1, m.cv.paid.edit.s2, m.cv.paid.edit.s3, m.cv.paid.edit.s4] as [string, string, string, string],
    stepOf: m.cv.paid.edit.stepOf,
    name: m.cv.paid.edit.name,
    email: m.cv.paid.edit.email,
    phone: m.cv.paid.edit.phone,
    phoneHint: m.cv.paid.edit.phoneHint,
    location: m.cv.paid.edit.location,
    links: m.cv.paid.edit.links,
    linksHint: m.cv.paid.edit.linksHint,
    headline: m.cv.paid.edit.headline,
    summary: m.cv.paid.edit.summary,
    skillsHint: m.cv.paid.edit.skillsHint,
    skillAdd: m.cv.paid.edit.skillAdd,
    skillAddBtn: m.cv.paid.edit.skillAddBtn,
    removeSkill: m.cv.paid.edit.removeSkill,
    removeBullet: m.cv.paid.edit.removeBullet,
    addBullet: m.cv.paid.edit.addBullet,
    honesty: m.cv.paid.edit.honesty,
    back: m.cv.paid.edit.back,
    next: m.cv.paid.edit.next,
    save: m.cv.paid.edit.save,
    saving: m.cv.paid.edit.saving,
    close: m.cv.paid.edit.close,
    reset: m.cv.paid.edit.reset,
    resetConfirm: m.cv.paid.edit.resetConfirm,
    saved: m.cv.paid.edit.saved,
    errors: { limit: m.cv.paid.edit.errLimit, window: m.cv.paid.edit.errWindow, generic: m.cv.paid.edit.errGeneric },
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-text">
        <Check className="size-4 shrink-0 text-success" aria-hidden />
        <span className="font-medium">{fill(d.confirmStrip, { amount, email: maskEmail(row.email) })}</span>
        {refundOpen && refundEnds && <span className="text-text-muted">{fill(d.confirmRefund, { date: fmt(refundEnds) })}</span>}
      </p>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <header>
          <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{d.title}</h1>
          <p className="mt-3 text-text-muted">{d.intro}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a href={`/api/cv/pdf/${row.token}?mode=final`} className={`${LINK} bg-accent-button text-white hover:opacity-90`}>
              {d.downloadFinal}
            </a>
            <CopyTextButton text={rebuildText(row)} label={d.copyText} done={d.copied} />
            <CvEditWizard
              key={`${row.token}-${row.regenCount}`}
              token={row.token}
              labels={editLabels}
              disabled={!canEdit}
              initial={{
                contact,
                headline: doc.headline,
                summary: doc.summary,
                skills: doc.skills,
                experience: doc.experience.map((e) => ({ company: e.company, title: e.title, start: e.start, end: e.end, bullets: e.bullets })),
                links: doc.links,
              }}
            />
          </div>
          {canEdit && !contact.phone && <p className="mt-2 text-xs text-text-muted">{d.noPhone}</p>}
          {!canEdit && <p className="mt-2 text-xs text-text-muted">{inWindow ? d.limit : fill(d.windowEnded, { date: fmt(windowEnds) })}</p>}

          <div className={`${card} mt-8`}>
            <h2 className="font-semibold text-text">{d.beforeSendTitle}</h2>
            <ol className="mt-3 space-y-2 text-sm text-text">
              {[d.beforeSend1, d.beforeSend2, d.beforeSend3].map((t, i) => (
                <li key={i} className="flex gap-3"><span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-strong">{i + 1}</span>{t}</li>
              ))}
            </ol>
          </div>
        </header>

        <CvPreview cur={cur} title={d.previewTitle} hint={d.previewHint} />
      </div>

      {row.status === "DELIVERED_PAID" && wizardParts(row) && (
        <>
          <WizardReady row={row} />
          <CvWizardCompare token={row.token} mine={wizardParts(row)!.structure} reviewed={a.improvedCv} matches={wizardParts(row)!.structure.experience.map((r) => matchRole(r, a.improvedCv.experience))} initial={cleanPicks((row.fills as { wizardPicks?: unknown } | null)?.wizardPicks)} labels={m.cv.paid.wizard} pdfBase={`/api/cv/wizard-pdf/${row.token}`} />
        </>
      )}

      {canEdit && row.status === "DELIVERED_PAID" && guidedRoles.length > 0 && <CvGuidedEditor token={row.token} roles={guidedRoles} labels={m.cv.paid.guided} />}

      {row.status === "DELIVERED_PAID" && <CvTemplatePicker token={row.token} current={templateOf(row.fills)} labels={m.cv.paid.templates} previewBase={`/api/cv/pdf/${row.token}`} />}

      {changes.length > 0 && (
        <section aria-labelledby="changed-title">
          <h2 id="changed-title" className="font-display text-2xl font-semibold text-text">{d.changedTitle}</h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-2">
            {changes.map((w, i) => (
              <li key={i} className={card}>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{w.section}</p>
                <p className="mt-3 text-xs font-semibold text-text-muted">{d.before}</p>
                <p className="mt-1 text-sm text-text-muted line-through decoration-text-muted/40">{w.before}</p>
                <p className="mt-3 text-xs font-semibold text-accent-strong">{d.after}</p>
                <p lang="en" className="mt-1 text-sm text-text">{w.afterEnglish}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {row.tier === 2 && <PackCard row={row} locale={locale} />}

      <DeliveryJobs row={row} locale={locale} />

      <section className={`${card} sm:flex sm:items-center sm:justify-between sm:gap-6`} aria-labelledby="recheck-title">
        <div>
          <h2 id="recheck-title" className="font-semibold text-text">{d.recheckTitle}</h2>
          <p className="mt-1 text-sm text-text-muted">{fill(d.recheckBody, { date: fmt(windowEnds) })}</p>
        </div>
        <div className="mt-3 sm:mt-0 sm:shrink-0">
          {row.recheckScore != null ? (
            <p className="text-sm font-medium text-text">{fill(d.recheckUsed, { score: row.recheckScore, before })}</p>
          ) : inWindow ? (
            <RecheckButton token={row.token} label={d.recheckButton} resultTpl={d.recheckResult} before={before} errorLabel={d.errGeneric} />
          ) : null}
        </div>
      </section>

      <SaveLink row={row} locale={locale} />

      {(waiting || (row.status === "DELIVERED_PAID" && !!row.extractedText && inWindow && (extra.rounds ?? 0) < MAX_DETAIL_ROUNDS)) && (
        <CvDetailsForm token={row.token} questions={a.followUps ?? []} labels={m.cv.paid.details} alreadySent={waiting} />
      )}

      <details className="group rounded-2xl border border-surface-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block font-display text-xl font-semibold text-text">{d.reportTitle}</span>
            <span className="mt-1 block text-sm text-text-muted">{fill(d.reportSummary, { issues: a.issues.length, rewrites: a.rewrites.length })}</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-line p-5 sm:p-6">
      <section className="space-y-6">
        {a.verdict && (
          <div className={`${card} border-accent/30`}>
            <h3 className="font-semibold text-text">{d.verdictTitle}</h3>
            <p className="mt-2 text-text">{a.verdict}</p>
          </div>
        )}
        <div className={card}>
          <h3 className="font-semibold text-text">{d.summary}</h3>
          <p className="mt-2 text-sm text-text-muted">{a.overall.summary}</p>
          {a.overall.strengths.length > 0 && (
            <>
              <h3 className="mt-4 font-semibold text-text">{d.strengths}</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-text">
                {a.overall.strengths.map((x) => (
                  <li key={x} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />{x}</li>
                ))}
              </ul>
            </>
          )}
          {a.overall.topPriorities.length > 0 && (
            <>
              <h3 className="mt-4 font-semibold text-text">{d.priorities}</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-text">
                {a.overall.topPriorities.map((x) => <li key={x}>{x}</li>)}
              </ol>
            </>
          )}
        </div>

        {a.issues.length > 0 && (
          <div>
            <h3 className="font-semibold text-text">{d.issues}</h3>
            <div className="mt-3 space-y-3">
              {a.issues.map((i, k) => (
                <article key={`${i.id}-${k}`} className={card}>
                  <p className="text-xs font-semibold text-text-muted">{m.cv.result.severity[i.severity]}</p>
                  <h4 className="mt-1 font-semibold text-text">{i.title}</h4>
                  <p className="mt-2 text-sm text-text-muted"><span className="font-medium text-text">{m.cv.result.why}:</span> {i.why}</p>
                  <p className="mt-2 text-sm text-text-muted"><span className="font-medium text-text">{m.cv.result.fix}:</span> {i.fix}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {a.rewrites.length > 0 && (
          <div>
            <h3 className="font-semibold text-text">{d.rewrites}</h3>
            <div className="mt-3 space-y-3">
              {a.rewrites.map((w, k) => (
                <article key={k} className={card}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{w.section}</p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{d.before}</p>
                  <p className="mt-1 rounded-xl bg-white/[0.04] p-3 text-sm text-text">{w.before}</p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-text-muted">{d.after}</p>
                  <p lang="en" className="mt-1 rounded-xl bg-white/[0.04] p-3 text-sm text-text">{w.afterEnglish}</p>
                  <dl className="mt-3 grid gap-1 text-xs text-text-muted sm:grid-cols-3">
                    <div><dt className="font-semibold text-text">{d.formulaVerb}</dt><dd lang="en">{w.formula.actionVerb}</dd></div>
                    <div><dt className="font-semibold text-text">{d.formulaTask}</dt><dd lang="en">{w.formula.task}</dd></div>
                    <div><dt className="font-semibold text-text">{d.formulaResult}</dt><dd lang="en">{w.formula.result}</dd></div>
                  </dl>
                  <p className="mt-2 text-sm text-text-muted">{w.explanation}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        <div className={card}>
          <h3 className="font-semibold text-text">{d.atsTitle}</h3>
          {a.ats.formatNotes.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-text">{d.atsFormat}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.ats.formatNotes.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          {a.ats.sectionNotes.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-text">{d.atsSections}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.ats.sectionNotes.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          {a.ats.keywordsPresent.length > 0 && (
            <p className="mt-3 text-sm text-text-muted"><span className="font-medium text-text">{d.atsHave}:</span> <span lang="en">{a.ats.keywordsPresent.join(", ")}</span></p>
          )}
          {a.ats.keywordsMissing.length > 0 && (
            <p className="mt-2 text-sm text-text-muted"><span className="font-medium text-text">{d.atsMissing}:</span> <span lang="en">{a.ats.keywordsMissing.join(", ")}</span></p>
          )}
        </div>

        <div className={card}>
          <h3 className="font-semibold text-text">{d.toneTitle}</h3>
          {a.toneMatch.summaryAssessment && <p className="mt-2 text-sm text-text-muted">{a.toneMatch.summaryAssessment}</p>}
          {a.toneMatch.summaryRewriteEnglish && (
            <>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-text-muted">{d.summaryNew}</p>
              <p lang="en" className="mt-1 rounded-xl bg-white/[0.04] p-3 text-sm text-text">{a.toneMatch.summaryRewriteEnglish}</p>
              <p className="mt-1 text-xs text-text-muted">{d.summaryNote}</p>
            </>
          )}
          {a.toneMatch.toneNotes.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-text">{d.toneNotes}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.toneMatch.toneNotes.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          <h4 className="mt-4 font-semibold text-text">{d.skillsTitle}</h4>
          {a.toneMatch.skillsAssessment && <p className="mt-1 text-sm text-text-muted">{a.toneMatch.skillsAssessment}</p>}
          {a.toneMatch.skillsToAdd.length > 0 && <p className="mt-2 text-sm text-text-muted"><span className="font-medium text-text">{d.skillsAdd}:</span> <span lang="en">{a.toneMatch.skillsToAdd.join(", ")}</span></p>}
          {a.toneMatch.skillsToRemove.length > 0 && <p className="mt-2 text-sm text-text-muted"><span className="font-medium text-text">{d.skillsRemove}:</span> <span lang="en">{a.toneMatch.skillsToRemove.join(", ")}</span></p>}
        </div>

        <div className={card}>
          <h3 className="font-semibold text-text">{d.fit}</h3>
          {a.remoteAiFit.expertiseSignals.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-text">{d.have}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.remoteAiFit.expertiseSignals.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          {a.remoteAiFit.missingSignals.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-text">{d.missing}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.remoteAiFit.missingSignals.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          {a.remoteAiFit.platformsFitNotes && <p className="mt-3 text-sm text-text-muted">{a.remoteAiFit.platformsFitNotes}</p>}
        </div>

        <ReportModules a={a} labels={m.cv.paid.modules} />

        {a.regionWarnings.length > 0 && (
          <div className={card}>
            <h3 className="font-semibold text-text">{d.region}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-muted">{a.regionWarnings.map((x, k) => <li key={k}>{x.note}</li>)}</ul>
          </div>
        )}
      </section>
        </div>
      </details>

      <footer className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{d.footerPayment}</p>
          <p className="text-sm text-text-muted">{refundEnds ? fill(d.refundNote, { date: fmt(refundEnds) }) : ""} <Link href="/cv-review/refund" className="underline">{m.cv.paid.checkout.refundLink}</Link></p>
          {refundOpen && !row.refundRequestedAt && (
            <a href={`mailto:info@sojistudio.com?subject=${encodeURIComponent(`${d.refundSubject} ${row.token.slice(0, 8)}`)}`} className="inline-flex min-h-11 items-center text-sm font-medium text-text underline">{d.refundCta}</a>
          )}
          {row.refundRequestedAt && !row.refundedAt && <p className="text-sm text-text">{d.refundDone}</p>}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{d.footerPrivacy}</p>
          <p><Link href={`/cv-review/delete/${row.token}`} className="inline-flex min-h-11 items-center text-sm text-text-muted underline hover:text-text">{d.deleteNote}</Link></p>
        </div>
        <p className="text-xs leading-relaxed text-text-muted sm:col-span-2">{m.cv.disclosure}</p>
      </footer>
    </div>
  );
}

/** Level 2: the link to the private Market Match page, once the owner has delivered the pack. */
async function PackCard({ row, locale }: { row: CvReview; locale: string }) {
  const pack = await prisma.cvPack.findUnique({ where: { cvId: row.id }, select: { token: true, status: true } });
  const d = cvMessages(row.reportLocale).cv.paid.delivery;
  if (!pack || pack.status !== "DELIVERED") return null;
  return (
    <section className={`${card} border-accent/30 sm:flex sm:items-center sm:justify-between sm:gap-6`}>
      <div>
        <h2 className="font-semibold text-text">{d.packTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{d.packBody}</p>
      </div>
      <Link href={`/cv-review/pack/${pack.token}`} locale={locale} className={`${LINK} mt-3 bg-accent-button text-white hover:opacity-90 sm:mt-0 sm:shrink-0`}>{d.packCta}</Link>
    </section>
  );
}

/** CV Rebuild: up to 10 open SOJI roles that fit the answers, best first, each with the reason (spec 18.1). Live, so a closed role never shows. */
async function DeliveryJobs({ row, locale }: { row: CvReview; locale: string }) {
  const prefs = parsePrefs(row.prefs as Record<string, unknown> | null);
  if (!prefs) return null;
  const m = cvMessages(row.reportLocale);
  const d = m.cv.deliveryJobs;
  const matches = (await sojiMatches(prefs, row.targetField, locale, rebuildText(row))).slice(0, 10);
  return (
    <section aria-labelledby="djobs-title">
      <h2 id="djobs-title" className="font-display text-2xl font-semibold text-text">{matches.length ? fill(d.titleN, { n: matches.length }) : d.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{matches.length ? d.intro : d.none}</p>
      {matches.length > 0 && (
        <ol className="mt-4 grid gap-5 sm:grid-cols-2">
          {matches.map((x) => (
            <li key={x.job.id} className="flex flex-col gap-2">
              <JobCard job={toCardData(x.job)} />
              <p className="text-sm text-text-muted">
                <span className="font-medium text-text">{m.cv.matches.fits}:</span> {matchReasonText(m, x.reason, row.reportLocale)}
              </p>
              <Link href={`/jobs/${x.job.slug}/apply`} className="inline-flex min-h-11 items-center justify-center self-start rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">
                {d.applyWith}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
