"use client";

import * as React from "react";
import Link from "next/link";
import { CircleAlert, Copy, Download, ExternalLink, Mail, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button, useButtonFeedback } from "@/components/app/v2/ui/button";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { toast } from "@/components/app/v2/ui/toast";
import { prepareForJob } from "@/app/actions/app-job-prep";
import { startApply, type CvChoiceKind } from "@/app/actions/app-apply";
import { aiUsable, applyShownStep, mailtoHref, prepSteps, type AiOptionKind, type CvChoice } from "@/lib/app/apply-flow";
import { tokenMs } from "@/components/app/v2/hooks/flip";
import { StepProgress, type StepProgressItem } from "@/components/app/v2/ui/step-progress";
import { fmtDate } from "@/lib/app/format";
import type { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { JobDetail } from "@/lib/app/job-detail";
import type { JobPrepState } from "./use-job-prep";
import { useShownConsent } from "@/components/app/v2/hooks/use-shown-consent";
import { AI_UI_COPY, costLine } from "@/lib/app/copy-ai-ui";
import { redactedLine } from "@/lib/app/copy-jobprep";
import { appLocale } from "@/lib/app/copy";
import { CV_DOC_LOCALES } from "@/lib/cv/cv-options";
import { intlLocale } from "@/lib/app/money";
import { LetterBlock, MessageEditor, PrepCvReview, useFlags } from "./apply-review-ai";
import { FlagNote, FlagNotice, NotVerifiedLine } from "@/components/app/v2/ui/flag-note";
import { LessonBar } from "@/components/app/v2/ui/lesson-bar";
import { useAviFlags } from "@/components/app/v2/screens/avi/avi-flags";
import { AVI_LESSON_COPY } from "@/lib/app/copy-avi-lesson";
import { fillAvi } from "@/lib/app/copy-avi";
import { lessonIndex, lessonStepOf } from "@/lib/app/avi/lesson";

type T = (typeof APPLY_V2_COPY)["en"];
type PrepC = (typeof JOBPREP_COPY)["en"];
export type ApplyStep = "choose" | "progress" | "review";
/** CvVersion sources the AI can start a full preparation from (same list as the server's REVIEWABLE_SOURCES). */
const REVIEWABLE = ["BASE", "MANUAL", "AI_REVIEW", "AI_LANG"];
/** "Partir de" value of "O meu perfil (novo CV base)". */
const PROFILE = "__profile";

export type OpenedApp = { id: string; status: string; listingOpenedAt: string; cvVersionId: string | null; cvChoice: CvChoiceKind };

export type ApplyDialogProps = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Where the dialog opens: the choice, the progress of a running preparation, or the review of a ready one. */
  startAt: ApplyStep;
  job: { slug: string; title: string; company: string };
  detail: JobDetail | null;
  t: T;
  prepCopy: PrepC;
  locale: string;
  ai: AiOptionKind;
  /** "Restam 7 de 10 esta semana · renovam à segunda" (paid plans). */
  quotaText: string;
  /** The preparation state (paid plans), polled by the panel while it runs. */
  prep: JobPrepState | null | undefined;
  cvs: CvChoice[];
  /** CvVersion source → label ("Do perfil", "Revisão IA"…). */
  sourceLabels: Record<string, string>;
  cvBase: string;
  profileHref: string;
  /** Definições › IA nas candidaturas (withdraw the consent). */
  consentHref: string;
  /** APP-558 (A5): Perfil › CVs, opening the upload or the guided "Criar o meu CV". */
  cvStartHref: { upload: string; create: string };
  /** The free plan's locked AI option: opens the trial dialog, or goes to the plan page. */
  onUpgrade: () => void;
  /** A preparation was requested: the panel reloads its state (and polls). */
  onRequested: () => void;
  /** R4-M1 · the server refused the consent (the text changed since it was shown): reload the state so the new text shows. */
  onConsentStale?: () => void;
  /** Called SYNCHRONOUSLY in the click that opens the listing or the e-mail, before the server answers (QA I1). */
  onOpening: () => void;
  onOpenFailed: () => void;
  /** The listing (or the e-mail) was recorded. */
  onOpened: (app: OpenedApp) => void;
  onMarkApplied: () => void;
  freeLimit: string;
};

/**
 * "Candidatar" (APP-552): choose a CV (tailored by the AI for this role, or one the person already has) → the honest
 * progress of the queue (the person can close) → review (copy, PDF, Word, edit) → open the listing (or prepare the e-mail
 * when the ad asks for it). SOJI never submits anything: the last step is the listing or the person's own mail app.
 * With "Um CV que já tens" the footer opens the listing straight away (3 taps; 2 on the free plan, QA I4).
 * Dialog on desktop, bottom sheet below 900 px. The panel remounts it on each opening (key).
 */
export function ApplyDialog(props: ApplyDialogProps) {
  const { open, onOpenChange, startAt, t, prep, ai } = props;
  const prepRow = prep?.prep ?? null;
  const [step, setStep] = React.useState<ApplyStep>(startAt);
  const [choice, setChoice] = React.useState<"ai" | "existing">(aiUsable(ai) && prep?.hasCv !== false ? "ai" : "existing");
  const [cvKey, setCvKey] = React.useState<string>(props.cvs[0]?.key ?? "");
  const [withMessage, setWithMessage] = React.useState(false);
  // The review shows the AI's work, or the CV picked in the list ("Escolher outro CV" from a ready preparation, QA M12).
  const [source, setSource] = React.useState<"prep" | "picked">(startAt === "review" ? "prep" : "picked");
  const [emailMode, setEmailMode] = React.useState(false);

  // The real queue drives the steps: ready → review; failed → back to the choice (with "não contou").
  const status = prepRow?.status;
  // M10: when READY arrives while the queue is on screen, the progress step stays for one --v2-dur-success so the last
  // checks draw, then the review is revealed. Ready already at opening, or reduced motion: no hold.
  const [readyAtOpen, setReadyAtOpen] = React.useState(status === "READY");
  const [held, setHeld] = React.useState(false);
  if (status !== "READY" && (readyAtOpen || held)) {
    setReadyAtOpen(false);
    setHeld(false);
  }
  const reduce = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const holding = step === "progress" && status === "READY" && !readyAtOpen && !held && !reduce;
  React.useEffect(() => {
    if (!holding) return;
    const ms = tokenMs(getComputedStyle(document.querySelector(".soji-app") ?? document.documentElement).getPropertyValue("--v2-dur-success"), 900);
    const id = window.setTimeout(() => setHeld(true), ms);
    return () => window.clearTimeout(id);
  }, [holding]);
  const shown: ApplyStep = applyShownStep(step, status, holding);
  const usingPrep = shown === "review" && prepRow?.status === "READY" && (source === "prep" || step === "progress");
  const picked = props.cvs.find((c) => c.key === cvKey) ?? null;
  // Avi fase 3: the lesson bar (switch avi_lesson, via the shell's AviFlagsProvider). Off = the dialog exactly as before.
  const { lesson } = useAviFlags();

  // QA M10: each new step puts the focus on its title, so a screen reader hears it (the opening is the Dialog's own rule).
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const firstStep = React.useRef(shown);
  React.useEffect(() => {
    if (shown === firstStep.current) return;
    firstStep.current = shown;
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  }, [shown]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide={shown === "review"}>
        <DialogHeader>
          <DialogTitle ref={titleRef}>{shown === "review" ? t.review.title : shown === "progress" ? t.progress.title : t.dialog.title}</DialogTitle>
          <DialogDescription>
            {props.job.title} · {props.job.company}
          </DialogDescription>
        </DialogHeader>
        {lesson && <ApplyLessonBar shown={shown} locale={props.locale} />}
        {shown === "choose" && (
          <ChooseStep
            {...props}
            choice={choice}
            setChoice={setChoice}
            cvKey={cvKey}
            setCvKey={setCvKey}
            withMessage={withMessage}
            setWithMessage={setWithMessage}
            picked={picked}
            onReviewPrep={() => {
              setSource("prep");
              setStep("review");
            }}
            onEmail={() => {
              setSource("picked");
              setEmailMode(true);
              setStep("review");
            }}
            onRequested={() => {
              setSource("prep");
              setStep("progress");
              props.onRequested();
            }}
          />
        )}
        {shown === "progress" && <ProgressStep t={t} status={status} messageOnly={prepRow?.kind === "MESSAGE"} paused={!!prep?.paused} pausedText={AI_UI_COPY[appLocale(props.locale)].cost.paused} onClose={() => onOpenChange(false)} />}
        {shown === "review" && (
          // M10: the result arrived while the dialog showed the queue → its sections uncover in order (CSS, once on mount).
          <div className="contents" data-v2-reveal={step === "progress" ? "" : undefined}>
          <ReviewStep
            {...props}
            prepRow={usingPrep ? prepRow : null}
            picked={usingPrep ? null : picked}
            emailFirst={emailMode}
            onRegenerated={() => {
              setSource("prep");
              setStep("progress");
              props.onRequested();
            }}
            onBack={() => {
              setEmailMode(false);
              setSource("picked");
              setStep("choose");
            }}
          />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** "CV · do perfil · 28 nov" (QA M1): the name, where it came from and when. */
function cvOptionLabel(c: CvChoice, p: Pick<ApplyDialogProps, "t" | "sourceLabels" | "locale">) {
  const src = c.kind === "file" ? p.t.existing.file : (p.sourceLabels[c.source] ?? c.source);
  return [c.label, src.toLocaleLowerCase(p.locale), fmtDate(c.at, "list", p.locale)].join(" · ");
}

/**
 * Opens the listing (or the mail app) and records it. The return watch is armed synchronously in the click, before the
 * server action is awaited (QA I1); the browser follows the link by itself (never prevented, so popups are not blocked).
 */
function useRecord(p: ApplyDialogProps, onFailed?: () => void) {
  const busy = React.useRef(false);
  return (cvKey: string | null) => {
    if (busy.current) return;
    busy.current = true;
    p.onOpening();
    void startApply({ jobRef: p.job.slug, cvKey })
      .catch(() => null)
      .then((r) => {
        busy.current = false;
        if (r?.ok) {
          p.onOpened({ id: r.id, status: r.status, listingOpenedAt: r.listingOpenedAt, cvVersionId: r.cvVersionId, cvChoice: r.cvChoice });
          p.onOpenChange(false);
        } else {
          p.onOpenFailed();
          onFailed?.(); // M12: the button that opened it shakes once
          toast.error(r && !r.ok && r.error === "free_limit" ? p.freeLimit : p.t.error);
        }
      });
  };
}

function ConsentLine({ p, consent, setConsent }: { p: ApplyDialogProps; consent: boolean; setConsent: (v: boolean) => void }) {
  // Pedro 30/11: consent once per account. Given → one short line with where to manage it; not given → the box.
  if (p.prep?.consented)
    return (
      <p className="v2-meta">
        {p.t.consent.short}{" "}
        <Button variant="link" size="sm" asChild>
          <Link href={p.consentHref}>{p.t.consent.manage}</Link>
        </Button>
      </p>
    );
  return <Checkbox label={<span className="v2-meta">{p.prepCopy.dialog.consent}</span>} checked={consent} onCheckedChange={(v) => setConsent(v === true)} />;
}

function ChooseStep(
  p: ApplyDialogProps & {
    choice: "ai" | "existing";
    setChoice: (c: "ai" | "existing") => void;
    cvKey: string;
    setCvKey: (k: string) => void;
    withMessage: boolean;
    setWithMessage: (v: boolean) => void;
    picked: CvChoice | null;
    onReviewPrep: () => void;
    onEmail: () => void;
  },
) {
  const { t, prepCopy, ai, choice, picked } = p;
  const prepRow = p.prep?.prep ?? null;
  const ready = prepRow?.status === "READY";
  // "Partir de": the versions the AI can start from, with name · source · date (QA M1).
  const sources = p.cvs.filter((c) => c.kind === "version" && REVIEWABLE.includes(c.source));
  // Pedro 14/12: the person picks — one of their CVs, or "O meu perfil" (a new base CV from the profile).
  const [version, setVersion] = React.useState(sources[0]?.id ?? PROFILE);
  const fromProfile = version === PROFILE;
  const gaps = p.prep?.profileGaps ?? [];
  const [note, setNote] = React.useState("");
  // R4-M1 · the box is tied to the version of the text shown; the server stores the consent only for the current version.
  const shownConsent = useShownConsent(p.prep?.consentVersion);
  const consent = shownConsent.checked;
  const setConsent = shownConsent.set;
  // APP-557 (A7): always ask the language; the ad's language comes preselected ("Língua do anúncio").
  const ui = AI_UI_COPY[appLocale(p.locale)];
  const adLang = p.detail?.adLanguage ?? null;
  const [language, setLanguage] = React.useState<string>(adLang ?? appLocale(p.locale));
  const langNames = React.useMemo(() => new Intl.DisplayNames([intlLocale(p.locale)], { type: "language" }), [p.locale]);
  const langLabel = (code: string) => {
    const n = langNames.of(code) ?? code;
    return n.charAt(0).toLocaleUpperCase(intlLocale(p.locale)) + n.slice(1);
  };
  // APP-558 (A5): no CV at all → AI preparations wait for one, with the two ways to get it.
  const noCv = !!p.prep && p.prep.hasCv === false;
  const trialUsed = ai === "quota" && !!p.prep?.usage.trial;
  const [pending, start] = React.useTransition();
  const questionId = React.useId();
  const msgReasonId = React.useId();
  const openFb = useButtonFeedback();
  const record = useRecord(p, openFb.error);

  const lockedReason =
    ai === "trial"
      ? t.choose.lockedTrial
      : ai === "pro"
        ? t.choose.lockedPro
        : ai === "no"
          ? prepCopy.notEligible
          : trialUsed
            ? ui.trial.used
            : ai === "quota"
              ? prepCopy.none.replace("{limit}", String(p.prep?.usage.limit ?? 10))
              : aiUsable(ai) && noCv
                ? ui.noCv.title
                : undefined;
  // APP-559 (A8): the free week shows "1 preparação incluída no teste" while it is unused; otherwise the shared pool.
  const pool = p.prep?.usage.trial ? (p.prep.usage.left > 0 ? ui.trial.included : "") : p.quotaText;
  const aiDesc = [t.choose.aiDesc, ai === "trial" && !ready ? t.choose.trialNote : "", aiUsable(ai) && !ready && !noCv ? pool : ""].filter(Boolean).join(" ");
  const options = [
    ...(ai === "off" && !ready
      ? []
      : [
          {
            value: "ai",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-4 shrink-0 text-v2-brand" aria-hidden /> {t.choose.ai}
              </span>
            ),
            description: <span className="num">{ready ? (prepRow?.kind === "MESSAGE" ? t.reviewCaptionMessage : t.reviewCaption) : aiDesc}</span>,
            // Free plan with the week unused: picking AI starts the week (funnel audit F0.1), so it is not locked.
            disabledReason: ready || ai === "trial" ? undefined : lockedReason,
          },
        ]),
    { value: "existing", label: t.choose.existing, description: t.choose.existingDesc },
  ];

  // The AI message needs a CV made in the App; one preparation per role (a ready or running one is reused, never doubled).
  const msgBlocked = !aiUsable(ai) || noCv ? lockedReason : prepRow && prepRow.status !== "FAILED" ? t.existing.aiMessageTaken : picked?.kind === "file" ? t.existing.aiMessageFile : undefined;
  const consented = !!p.prep?.consented;
  const needsConsent = !ready && (choice === "ai" || (p.withMessage && !msgBlocked));
  const consentOk = consented || consent;

  const request = (kind: "FULL" | "MESSAGE") =>
    start(async () => {
      const versionId = kind === "MESSAGE" ? (picked?.id ?? null) : fromProfile ? null : version || null;
      const r = await prepareForJob({ jobRef: p.job.slug, versionId, note, consentVersion: shownConsent.version, kind, language, fromProfile: kind === "FULL" && fromProfile }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (r?.ok) p.onRequested();
      else {
        if (r && !r.ok && r.error === "consent") p.onConsentStale?.();
        toast.error(r ? prepCopy.errors[r.error] : t.error);
      }
    });

  const detail = p.detail;
  const listingHref = detail?.hasApplyLink !== false ? (detail?.applyHref ?? null) : null;
  const email = detail?.applyEmail ?? null;
  const pickedKey = picked?.key ?? null;

  return (
    <div className="flex flex-col gap-4">
      <p id={questionId} className="v2-label">
        {t.choose.question}
      </p>
      <ChoiceList type="single" labelledBy={questionId} label={t.choose.question} options={options} value={choice} onChange={(v) => p.setChoice(v as "ai" | "existing")} />
      {((ai === "trial" && choice !== "ai") || ai === "pro" || trialUsed) && (
        <Button variant="link" className="self-start" onClick={p.onUpgrade}>
          <Sparkles aria-hidden /> {ai === "trial" ? t.choose.trialCta : trialUsed ? ui.trial.cta : t.choose.proCta}
        </Button>
      )}
      {/* Test 13/12: only under the AI option; with "Um CV que já tens" chosen it contradicted the list below. */}
      {choice === "ai" && aiUsable(ai) && noCv && !ready && (
        <div className="v2-ai-cost" role="group" aria-label={ui.noCv.title}>
          <p className="v2-label">{ui.noCv.title}</p>
          <p className="v2-body">{ui.noCv.body}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" asChild>
              <Link href={p.cvStartHref.create}>{ui.noCv.create}</Link>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <Link href={p.cvStartHref.upload}>{ui.noCv.upload}</Link>
            </Button>
          </div>
        </div>
      )}
      {p.prep?.paused && aiUsable(ai) && !ready && (
        <p className="v2-meta" role="status">
          {ui.cost.paused}
        </p>
      )}
      {choice === "ai" && ai === "retry" && !ready && (
        <p className="v2-meta" role="status">
          {t.choose.retry}
        </p>
      )}
      {choice === "ai" && ai === "check" && !ready && <p className="v2-meta">{t.choose.check}</p>}

      {(choice === "ai" ? !ready && !noCv : p.withMessage && !msgBlocked) && (
        <Field label={ui.language.label} hint={adLang ? (language === adLang ? ui.language.hint : `${ui.language.hint}: ${langLabel(adLang)}`) : undefined}>
          <Select value={language} onValueChange={setLanguage} options={CV_DOC_LOCALES.map((code) => ({ value: code, label: langLabel(code) }))} />
        </Field>
      )}
      {choice === "ai" ? (
        !ready &&
        !noCv && (
          <>
            <Field label={prepCopy.dialog.cv}>
              <Select value={version} onValueChange={setVersion} options={[...sources.map((c) => ({ value: c.id!, label: cvOptionLabel(c, p) })), { value: PROFILE, label: prepCopy.dialog.cvBase }]} />
            </Field>
            {fromProfile && gaps.length > 0 && (
              <div className="v2-meta flex items-start gap-1.5" role="note">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-v2-warn" />
                <p>
                  <span className="v2-label">{prepCopy.gaps.title}</span> {prepCopy.gaps.body.replace("{list}", gaps.map((g) => prepCopy.gaps.parts[g]).join(", "))}{" "}
                  <Button variant="link" size="sm" asChild>
                    <Link href={p.profileHref}>{prepCopy.gaps.cta}</Link>
                  </Button>
                </p>
              </div>
            )}
            <Field label={prepCopy.dialog.note}>
              <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={prepCopy.dialog.notePlaceholder} />
            </Field>
          </>
        )
      ) : (
        <ExistingList {...p} msgBlocked={msgBlocked} msgReasonId={msgReasonId} />
      )}

      {needsConsent && <ConsentLine p={p} consent={consent} setConsent={setConsent} />}

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={() => p.onOpenChange(false)}>
          {t.dialog.close}
        </Button>
        {choice === "ai" ? (
          ready ? (
            <Button onClick={p.onReviewPrep}>{t.choose.next}</Button>
          ) : ai === "trial" ? (
            <Button onClick={p.onUpgrade}>
              <Sparkles aria-hidden /> {t.choose.trialCta}
            </Button>
          ) : (
            <Button
              loading={pending}
              loadingLabel={prepCopy.queued}
              disabledReason={!aiUsable(ai) || noCv ? lockedReason : consentOk ? undefined : prepCopy.dialog.consentNeeded}
              reasonPlacement="tooltip"
              onClick={() => request("FULL")}
            >
              <Sparkles aria-hidden /> {prepCopy.dialog.submit}
            </Button>
          )
        ) : p.withMessage && !msgBlocked ? (
          <Button loading={pending} loadingLabel={prepCopy.queued} disabledReason={consentOk ? undefined : prepCopy.dialog.consentNeeded} reasonPlacement="tooltip" onClick={() => request("MESSAGE")}>
            <Sparkles aria-hidden /> {t.existing.prepare}
          </Button>
        ) : listingHref ? (
          // QA I4: no review step without AI; the listing opens straight from here.
          <Button asChild {...openFb.bind}>
            <a href={listingHref} target="_blank" rel="noopener" onClick={() => record(pickedKey)}>
              <ExternalLink aria-hidden /> {t.review.openListing}
            </a>
          </Button>
        ) : (
          <Button onClick={p.onEmail}>{t.existing.continue}</Button>
        )}
      </DialogFooter>
      {choice === "existing" && !(p.withMessage && !msgBlocked) && listingHref && email && (
        <Button variant="link" className="self-end" onClick={p.onEmail}>
          <Mail aria-hidden /> {t.email.orEmail}
        </Button>
      )}
    </div>
  );
}

function ExistingList(p: ApplyDialogProps & { cvKey: string; setCvKey: (k: string) => void; withMessage: boolean; setWithMessage: (v: boolean) => void; msgBlocked?: string; msgReasonId: string }) {
  const { t } = p;
  const labelId = React.useId();
  return (
    <div className="flex flex-col gap-3">
      {p.cvs.length ? (
        <>
          <p id={labelId} className="v2-label">
            {t.existing.label}
          </p>
          <ChoiceList
            type="single"
            labelledBy={labelId}
            label={t.existing.label}
            value={p.cvKey}
            onChange={p.setCvKey}
            options={p.cvs.map((c) => ({
              value: c.key,
              label: c.label,
              description: [c.best ? t.existing.best : null, t.existing.meta.replace("{source}", c.kind === "file" ? t.existing.file : (p.sourceLabels[c.source] ?? c.source)).replace("{date}", fmtDate(c.at, "list", p.locale))]
                .filter(Boolean)
                .join(" · "),
            }))}
          />
        </>
      ) : (
        <div className="flex flex-col items-start gap-1">
          <p className="v2-meta">{t.existing.none}</p>
          <Button variant="link" asChild>
            <Link href={p.profileHref}>{t.existing.noneLink}</Link>
          </Button>
        </div>
      )}
      {p.ai !== "off" && p.ai !== "trial" && p.ai !== "pro" && p.cvs.length > 0 && (
        <div className="flex flex-col gap-1">
          <Checkbox
            label={
              <span className="flex flex-col">
                <span className="v2-label inline-flex items-center gap-1.5">
                  <Sparkles className="size-4 text-v2-brand" aria-hidden /> {t.existing.aiMessage}
                </span>
                <span className="v2-meta num">{[t.existing.aiMessageDesc, p.msgBlocked ? "" : p.quotaText].filter(Boolean).join(" · ")}</span>
              </span>
            }
            checked={p.withMessage && !p.msgBlocked}
            onCheckedChange={(v) => p.setWithMessage(v === true)}
            unavailableReasonId={p.msgBlocked ? p.msgReasonId : undefined}
          />
          {p.msgBlocked && (
            <p id={p.msgReasonId} className="v2-meta pl-8">
              {p.msgBlocked}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The queue's real states, as steps (role=status announces each change). No fake bar. */
function ProgressStep({ t, status, messageOnly, paused, pausedText, onClose }: { t: T; status: string | null | undefined; messageOnly: boolean; paused: boolean; pausedText: string; onClose: () => void }) {
  const s = prepSteps(status);
  const items: StepProgressItem[] = [
    { key: "queued", label: t.progress.queued, state: s.queued },
    { key: "running", label: messageOnly ? t.progress.runningMessage : t.progress.running, state: s.running },
    { key: "ready", label: t.progress.ready, state: s.ready },
  ];
  return (
    <div className="flex flex-col gap-4">
      {/* M10: the real queue state drives every step (QUEUED → RUNNING → READY); nothing advances on a timer. */}
      <StepProgress
        items={items}
        words={{ done: t.progress.done, active: t.progress.active, todo: t.progress.todo }}
        readyText={t.progress.ready}
        className={status !== "READY" ? "v2-aura v2-aura--soft v2-aura--breathe" : undefined}
      />
      {/* APP-559: the monthly cap holds the queue; the server's own words, nothing is spent. */}
      {paused && status === "QUEUED" ? (
        <p className="v2-meta" role="status">
          {pausedText}
        </p>
      ) : null}
      <p className="v2-meta">{t.progress.note}</p>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          {t.dialog.close}
        </Button>
      </DialogFooter>
    </div>
  );
}

type PrepRow = NonNullable<NonNullable<JobPrepState>["prep"]>;

function ReviewStep(p: ApplyDialogProps & { prepRow: PrepRow | null; picked: CvChoice | null; emailFirst: boolean; onBack: () => void; onRegenerated: () => void }) {
  const { t, prepCopy, prepRow, picked, detail } = p;
  const ui = AI_UI_COPY[appLocale(p.locale)];
  const [tab, setTab] = React.useState<"message" | "cv">("message");
  const openFb = useButtonFeedback();
  const record = useRecord(p, openFb.error);
  // APP-557 (A4): the message is editable; what the person copies, mails or keeps is their edited text.
  const [edited, setEdited] = React.useState<string | null>(null);
  const message = edited ?? prepRow?.message ?? "";
  const cost = costLine(ui.cost, p.prep?.usage, !!p.prep?.paused);
  // The CV the person applies with: the one the AI made, their own (message only), or the one they picked.
  // QA I1: after "Recusar tudo" on a CV in another language, the person applies with the original CV.
  const [reviewNow, setReviewNow] = React.useState(prepRow?.review ?? null);
  const aiVersion = reviewNow?.useSource ? reviewNow.sourceVersionId : prepRow?.versionId;
  const versionId = prepRow ? (prepRow.kind === "MESSAGE" ? prepRow.sourceVersionId : aiVersion) : picked?.kind === "version" ? picked.id : null;
  const cvKey = versionId ? `v:${versionId}` : picked?.kind === "file" ? "file" : null;
  const cvLabel = prepRow ? (prepRow.kind === "MESSAGE" ? (p.cvs.find((c) => c.id === prepRow.sourceVersionId)?.label ?? t.review.noCv) : null) : (picked?.label ?? t.review.noCv);
  // QA M4: the e-mail step only offers a real PDF (a version exported as PDF, or an imported PDF); a Word file is not offered as PDF.
  const pdfHref = versionId ? `${p.cvBase}/${versionId}/export?format=pdf` : picked?.kind === "file" && picked.fileType !== "docx" ? `${p.cvBase}/file` : null;
  const listingHref = detail?.hasApplyLink !== false ? (detail?.applyHref ?? null) : null;
  const email = detail?.applyEmail ?? null;
  // QA M7/M9: an address that cannot make a valid link falls back to the listing; a long message is copied, not put in the link.
  const mail = email ? mailtoHref(email, t.email.subject.replace("{title}", p.job.title), message) : null;
  // Pedro/Lead: the listing stays the primary whenever the role has a link; the e-mail is the alternative (primary only without a link).
  const emailPrimary = !!mail && !listingHref;
  const showEmail = !!mail;
  void p.emailFirst;

  const showTabs = !!prepRow && !!message && prepRow.kind === "FULL";
  // QA R2-M1: the preview follows accept/decline at once (the server returns the CV text after each decision).
  const text = tab === "cv" && showTabs ? (reviewNow?.cvText ?? prepRow?.cvText ?? "") : message;
  const copyMessage = () => void navigator.clipboard.writeText(message).then(() => toast.success(prepCopy.copied)).catch(() => undefined);
  // APP-557 · names to confirm (worker soft flags): marked, confirmed one by one, never blocking.
  const prepFlags = useFlags("prep", prepRow?.id, prepRow?.flags, ui.flags.error);
  const letterRow = p.prep?.letter?.status === "READY" ? p.prep.letter : null;
  const letterFlags = useFlags("prep", letterRow?.id, letterRow?.flags, ui.flags.error);
  // R3-M4 (worker 529447a): how many contact details were removed from what went to the AI.
  const redacted = prepRow ? redactedLine(appLocale(p.locale), prepRow.redactions) : null;
  return (
    <div className="flex flex-col gap-4">
      {redacted && <p className="v2-meta">{redacted}</p>}
      {prepRow?.notVerified && <NotVerifiedLine text={ui.flags.notVerified} />}
      {showTabs && (
        <Segmented
          ariaLabel={t.review.title}
          value={tab}
          onChange={setTab}
          size="sm"
          options={[
            { value: "message", label: prepCopy.messageTab },
            { value: "cv", label: prepCopy.cvTab },
          ]}
        />
      )}
      {prepRow && message && tab === "message" ? (
        <div className="v2-ai-block">
          <FlagNote flags={prepFlags.flags} labels={ui.flags} onConfirm={prepFlags.confirm} busy={prepFlags.busy} onEdit={() => document.getElementById("prep-message")?.focus()} />
          <MessageEditor prepId={prepRow.id} value={message} onChange={setEdited} ui={ui} label={ui.message.title} max={1500} id="prep-message" />
        </div>
      ) : message && (tab === "message" || showTabs) ? (
        <pre className="v2-prose max-h-64 overflow-y-auto rounded-v2-md bg-v2-surface-2 p-4 font-sans whitespace-pre-wrap text-v2-fg" tabIndex={0}>
          {text}
        </pre>
      ) : null}
      {prepRow && showTabs && tab === "cv" && <PrepCvReview prep={prepRow} ui={ui} cost={cost} usage={p.prep?.usage ?? null} paused={!!p.prep?.paused} jobRef={p.job.slug} consented={!!p.prep?.consented} consentVersion={p.prep?.consentVersion ?? null} onConsentStale={p.onConsentStale} prepCopy={prepCopy} onRegenerated={p.onRegenerated} onReview={setReviewNow} flags={prepFlags.flags} />}
      {(!showTabs || tab === "cv") && cvLabel && <p className="v2-body">{t.review.using.replace("{cv}", cvLabel)}</p>}
      <div className="flex flex-wrap gap-2">
        {message && tab === "message" && (
          <Button size="sm" variant="secondary" onClick={copyMessage}>
            <Copy aria-hidden /> {prepCopy.copy}
          </Button>
        )}
        {(tab === "cv" || !showTabs) && versionId && (
          <>
            {!showEmail && (
              <Button size="sm" variant="secondary" asChild>
                <a href={`${p.cvBase}/${versionId}/export?format=pdf`}>{prepCopy.pdf}</a>
              </Button>
            )}
            <Button size="sm" variant="secondary" asChild>
              <a href={`${p.cvBase}/${versionId}/export?format=docx`}>{prepCopy.word}</a>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link href={p.cvBase}>{prepCopy.edit}</Link>
            </Button>
          </>
        )}
        {(tab === "cv" || !showTabs) && !versionId && picked?.kind === "file" && !showEmail && (
          <Button size="sm" variant="secondary" asChild>
            <a href={`${p.cvBase}/file`}>
              <Download aria-hidden /> {t.review.download}
            </a>
          </Button>
        )}
      </div>
      {prepRow && tab === "message" && (
        <LetterBlock
          jobRef={p.job.slug}
          versionId={prepRow.kind === "MESSAGE" ? prepRow.sourceVersionId : (prepRow.versionId ?? prepRow.sourceVersionId)}
          language={prepRow.language}
          letter={p.prep?.letter ?? null}
          ui={ui}
          cost={cost}
          usable={(p.prep?.usage.left ?? 0) > 0 && !p.prep?.paused}
          consented={!!p.prep?.consented}
          consentVersion={p.prep?.consentVersion ?? null}
          onConsentStale={p.onConsentStale}
          prepCopy={prepCopy}
          letterBase={`${p.cvBase}/letter`}
          flagState={letterFlags}
          onRequested={p.onRequested}
        />
      )}

      {showEmail && mail ? (
        <div className="flex flex-col gap-2">
          {!emailPrimary && <p className="v2-label">{t.email.orEmail}</p>}
          <p className="v2-meta">{mail.withBody ? t.email.note : message ? t.email.noteLong : t.email.noteNoMessage}</p>
          <p className="v2-label">{t.email.to.replace("{email}", email!)}</p>
          {pdfHref ? (
            <>
              <p className="v2-body">{t.email.step1}</p>
              <Button variant="secondary" size="sm" className="self-start" asChild>
                <a href={pdfHref}>
                  <Download aria-hidden /> {t.email.download}
                </a>
              </Button>
            </>
          ) : (
            <p className="v2-body">{t.email.step1Own}</p>
          )}
          <p className="v2-body">{t.email.step2}</p>
          {!emailPrimary && (
            <Button variant="secondary" size="sm" className="self-start" asChild>
              <a href={mail.href} onClick={() => record(cvKey)}>
                <Mail aria-hidden /> {t.email.open}
              </a>
            </Button>
          )}
        </div>
      ) : listingHref ? (
        <p className="v2-meta">{t.review.listingNote}</p>
      ) : (
        <p className="v2-meta" role="status">
          {t.review.noLink.replace("{company}", p.job.company)}
        </p>
      )}

      {/* Information only: "Abrir anúncio" and the downloads stay available. */}
      <FlagNotice count={prepFlags.open + letterFlags.open} labels={ui.flags} />
      <DialogFooter>
        <Button variant="secondary" onClick={p.onBack}>
          {t.dialog.back}
        </Button>
        {listingHref ? (
          <Button asChild {...openFb.bind}>
            <a href={listingHref} target="_blank" rel="noopener" onClick={() => record(cvKey)}>
              <ExternalLink aria-hidden /> {t.review.openListing}
            </a>
          </Button>
        ) : emailPrimary && mail ? (
          <Button asChild {...openFb.bind}>
            <a href={mail.href} onClick={() => record(cvKey)}>
              <Mail aria-hidden /> {t.email.open}
            </a>
          </Button>
        ) : (
          <Button onClick={p.onMarkApplied}>{t.review.markApplied}</Button>
        )}
      </DialogFooter>
    </div>
  );
}

/** Avi fase 3 · "Passo 2 de 5 · Preparar" + Avi's line for the dialog's step (choose/progress/review = steps 1–3 of 5). */
function ApplyLessonBar({ shown, locale }: { shown: ApplyStep; locale: string }) {
  const c = AVI_LESSON_COPY[appLocale(locale)].bar;
  const step = lessonStepOf(shown);
  const n = lessonIndex(step);
  return (
    <LessonBar
      label={c.label}
      stepText={fillAvi(c.step, { n, name: c.names[step] })}
      index={n}
      total={5}
      say={c.say[shown === "choose" ? "cv" : shown === "progress" ? "prepare" : "review"]}
      pose={shown === "progress" ? "pensar" : "lembrar"}
    />
  );
}

