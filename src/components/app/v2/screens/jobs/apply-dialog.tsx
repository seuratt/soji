"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, Download, ExternalLink, Loader2, Mail, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { ChoiceList } from "@/components/app/v2/ui/choice-list";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { StatusDot } from "@/components/app/v2/ui/count-filters";
import { toast } from "@/components/app/v2/ui/toast";
import { prepareForJob } from "@/app/actions/app-job-prep";
import { startApply } from "@/app/actions/app-apply";
import { aiUsable, mailtoHref, prepSteps, type AiOptionKind, type CvChoice, type StepState } from "@/lib/app/apply-flow";
import { fmtDate } from "@/lib/app/format";
import type { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { JobDetail } from "@/lib/app/job-detail";
import type { JobPrepState } from "./use-job-prep";

type T = (typeof APPLY_V2_COPY)["en"];
type PrepC = (typeof JOBPREP_COPY)["en"];
export type ApplyStep = "choose" | "progress" | "review";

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
  /** The free plan's locked AI option: opens the trial dialog, or goes to the plan page. */
  onUpgrade: () => void;
  /** A preparation was requested: the panel reloads its state (and polls). */
  onRequested: () => void;
  /** The listing (or the e-mail) was opened and recorded: the panel waits for the person to come back to ask. */
  onOpened: (app: { id: string; status: string; listingOpenedAt: string; cvVersionId: string | null }) => void;
  onMarkApplied: () => void;
  freeLimit: string;
};

/**
 * "Candidatar" (APP-552): choose a CV (tailored by the AI for this role, or one the person already has) → the honest
 * progress of the queue (the person can close) → review (copy, PDF, Word, edit) → open the listing or prepare the e-mail.
 * SOJI never submits anything: the last step is always the listing or the person's own mail app.
 * Dialog on desktop, bottom sheet below 900 px (the library's Dialog).
 */
export function ApplyDialog(props: ApplyDialogProps) {
  const { open, onOpenChange, startAt, t, prep, ai } = props;
  const prepRow = prep?.prep ?? null;
  const [step, setStep] = React.useState<ApplyStep>(startAt);
  const [choice, setChoice] = React.useState<"ai" | "existing">(aiUsable(ai) ? "ai" : "existing");
  const [cvKey, setCvKey] = React.useState<string>(props.cvs[0]?.key ?? "");
  const [withMessage, setWithMessage] = React.useState(false);

  // Each opening remounts the dialog (the panel changes its key), so it starts where the panel says.
  // The real queue drives the steps: ready → review; failed → back to the choice (with "não contou").
  const status = prepRow?.status;
  const shown: ApplyStep = step === "progress" && status === "READY" ? "review" : step === "progress" && status === "FAILED" ? "choose" : step;

  // A review without AI uses the CV picked in the list; with a preparation, the CV it made (or the person's own, message only).
  const usingPrep = shown === "review" && prepRow?.status === "READY";
  const picked = props.cvs.find((c) => c.key === cvKey) ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{shown === "review" ? t.review.title : shown === "progress" ? t.progress.title : t.dialog.title}</DialogTitle>
          <DialogDescription>
            {props.job.title} · {props.job.company}
          </DialogDescription>
        </DialogHeader>
        {shown === "choose" && (
          <ChooseStep
            {...props}
            choice={choice}
            setChoice={setChoice}
            cvKey={cvKey}
            setCvKey={setCvKey}
            withMessage={withMessage}
            setWithMessage={setWithMessage}
            onReview={() => setStep("review")}
            onRequested={() => {
              setStep("progress");
              props.onRequested();
            }}
          />
        )}
        {shown === "progress" && <ProgressStep t={t} status={status} messageOnly={prepRow?.kind === "MESSAGE"} onClose={() => onOpenChange(false)} />}
        {shown === "review" && (
          <ReviewStep
            {...props}
            prepRow={usingPrep ? prepRow : null}
            picked={usingPrep ? null : picked}
            onBack={prepRow?.status === "READY" ? undefined : () => setStep("choose")}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChooseStep(
  p: ApplyDialogProps & {
    choice: "ai" | "existing";
    setChoice: (c: "ai" | "existing") => void;
    cvKey: string;
    setCvKey: (k: string) => void;
    withMessage: boolean;
    setWithMessage: (v: boolean) => void;
    onReview: () => void;
  },
) {
  const { t, prepCopy, ai, choice } = p;
  const versions = p.prep?.versions ?? [];
  const [version, setVersion] = React.useState(versions[0]?.id ?? "");
  const [note, setNote] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [pending, start] = React.useTransition();
  const questionId = React.useId();
  const msgReasonId = React.useId();

  const lockedReason =
    ai === "trial" ? t.choose.lockedTrial : ai === "pro" ? t.choose.lockedPro : ai === "no" ? prepCopy.notEligible : ai === "quota" ? (p.prep?.usage.trial ? prepCopy.noneTrial : prepCopy.none).replace("{limit}", String(p.prep?.usage.limit ?? 10)) : undefined;
  const aiDesc = [t.choose.aiDesc, aiUsable(ai) ? p.quotaText : ""].filter(Boolean).join(" ");
  const options = [
    ...(ai === "off"
      ? []
      : [
          {
            value: "ai",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-4 shrink-0 text-v2-brand" aria-hidden /> {t.choose.ai}
              </span>
            ),
            description: <span className="num">{aiDesc}</span>,
            disabledReason: lockedReason,
          },
        ]),
    { value: "existing", label: t.choose.existing, description: t.choose.existingDesc },
  ];

  const picked = p.cvs.find((c) => c.key === p.cvKey) ?? null;
  // The AI message needs a CV made in the App (the imported file is not text the AI can read here).
  const msgBlocked = !aiUsable(ai) ? lockedReason : picked?.kind === "file" ? t.existing.aiMessageFile : undefined;
  const needsConsent = choice === "ai" || (p.withMessage && !msgBlocked);

  const request = (kind: "FULL" | "MESSAGE") =>
    start(async () => {
      const versionId = kind === "MESSAGE" ? (picked?.id ?? null) : version || null;
      const r = await prepareForJob({ jobRef: p.job.slug, versionId, note, consent, kind }).catch(() => null);
      if (r?.ok) p.onRequested();
      else toast.error(r ? prepCopy.errors[r.error] : t.error);
    });

  return (
    <div className="flex flex-col gap-4">
      <p id={questionId} className="v2-label">
        {t.choose.question}
      </p>
      <ChoiceList type="single" labelledBy={questionId} label={t.choose.question} options={options} value={choice} onChange={(v) => p.setChoice(v as "ai" | "existing")} />
      {(ai === "trial" || ai === "pro") && (
        <Button variant="link" className="self-start" onClick={p.onUpgrade}>
          <Sparkles aria-hidden /> {ai === "trial" ? t.choose.trialCta : t.choose.proCta}
        </Button>
      )}
      {choice === "ai" && ai === "retry" && <p className="v2-meta" role="status">{t.choose.retry}</p>}
      {choice === "ai" && ai === "check" && <p className="v2-meta">{t.choose.check}</p>}

      {choice === "ai" ? (
        <>
          <Field label={prepCopy.dialog.cv}>
            {versions.length ? (
              <Select value={version} onValueChange={setVersion} options={versions.map((v) => ({ value: v.id, label: v.label }))} />
            ) : (
              <Input value={prepCopy.dialog.cvBase} readOnly />
            )}
          </Field>
          <Field label={prepCopy.dialog.note}>
            <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={prepCopy.dialog.notePlaceholder} />
          </Field>
        </>
      ) : (
        <ExistingList {...p} picked={picked} msgBlocked={msgBlocked} msgReasonId={msgReasonId} />
      )}

      {needsConsent && <Checkbox label={<span className="v2-meta">{prepCopy.dialog.consent}</span>} checked={consent} onCheckedChange={(v) => setConsent(v === true)} />}

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={() => p.onOpenChange(false)}>
          {t.dialog.close}
        </Button>
        {choice === "ai" ? (
          <Button loading={pending} loadingLabel={prepCopy.queued} disabledReason={consent ? undefined : prepCopy.dialog.consentNeeded} reasonPlacement="tooltip" onClick={() => request("FULL")}>
            <Sparkles aria-hidden /> {prepCopy.dialog.submit}
          </Button>
        ) : p.withMessage && !msgBlocked ? (
          <Button loading={pending} loadingLabel={prepCopy.queued} disabledReason={consent ? undefined : prepCopy.dialog.consentNeeded} reasonPlacement="tooltip" onClick={() => request("MESSAGE")}>
            <Sparkles aria-hidden /> {t.existing.prepare}
          </Button>
        ) : (
          <Button onClick={p.onReview}>{t.existing.continue}</Button>
        )}
      </DialogFooter>
    </div>
  );
}

function ExistingList(p: ApplyDialogProps & { cvKey: string; setCvKey: (k: string) => void; withMessage: boolean; setWithMessage: (v: boolean) => void; picked: CvChoice | null; msgBlocked?: string; msgReasonId: string }) {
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
function ProgressStep({ t, status, messageOnly, onClose }: { t: T; status: string | null | undefined; messageOnly: boolean; onClose: () => void }) {
  const s = prepSteps(status);
  const word: Record<StepState, string> = { done: t.progress.done, active: t.progress.active, todo: t.progress.todo };
  const rows: [keyof typeof s, string][] = [
    ["queued", t.progress.queued],
    ["running", messageOnly ? t.progress.runningMessage : t.progress.running],
    ["ready", t.progress.ready],
  ];
  const now = rows.find(([k]) => s[k] === "active");
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {rows.map(([k, label]) => (
          <li key={k} className="flex items-center gap-3" aria-current={s[k] === "active" ? "step" : undefined}>
            <span className="grid size-5 place-items-center" aria-hidden>
              {s[k] === "active" ? <Loader2 className="v2-spin size-4 text-v2-brand" /> : <StatusDot tone={s[k] === "done" ? "success" : "closed"} size="md" />}
            </span>
            <span className={s[k] === "todo" ? "v2-body text-v2-fg-3" : "v2-body"}>
              {label}
              <span className="sr-only"> · {word[s[k]]}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">
        {now ? `${now[1]} · ${word.active}` : t.progress.ready}
      </p>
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

function ReviewStep(p: ApplyDialogProps & { prepRow: PrepRow | null; picked: CvChoice | null; onBack?: () => void }) {
  const { t, prepCopy, prepRow, picked, detail } = p;
  const [tab, setTab] = React.useState<"message" | "cv">("message");
  const [busy, setBusy] = React.useState(false);
  const message = prepRow?.message ?? "";
  // The CV the person applies with: the one the AI made, their own (message only), or the one they picked.
  const versionId = prepRow ? (prepRow.kind === "MESSAGE" ? prepRow.sourceVersionId : prepRow.versionId) : picked?.kind === "version" ? picked.id : null;
  const cvLabel = prepRow ? (prepRow.kind === "MESSAGE" ? (p.cvs.find((c) => c.id === prepRow.sourceVersionId)?.label ?? t.review.noCv) : null) : (picked?.label ?? t.review.noCv);
  const pdfHref = versionId ? `${p.cvBase}/${versionId}/export?format=pdf` : picked?.kind === "file" ? `${p.cvBase}/file` : null;
  const email = detail?.applyEmail ?? null;
  const hasLink = detail?.hasApplyLink !== false;
  const listingHref = detail?.applyHref ?? null;

  const record = async () => {
    if (busy) return;
    setBusy(true);
    const key = versionId ? `v:${versionId}` : picked?.kind === "file" ? "file" : null;
    const r = await startApply({ jobRef: p.job.slug, cvKey: key }).catch(() => null);
    setBusy(false);
    if (r?.ok) {
      p.onOpened({ id: r.id, status: r.status, listingOpenedAt: r.listingOpenedAt, cvVersionId: versionId });
      p.onOpenChange(false);
    } else toast.error(r && !r.ok && r.error === "free_limit" ? p.freeLimit : t.error);
  };

  const showTabs = !!prepRow && !!message;
  const text = tab === "cv" ? (prepRow?.kind === "FULL" ? (prepRow.cvText ?? "") : "") : message;
  return (
    <div className="flex flex-col gap-4">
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
      {showTabs && text ? (
        <pre className="v2-prose max-h-64 overflow-y-auto rounded-v2-md bg-v2-surface-2 p-4 font-sans whitespace-pre-wrap text-v2-fg" tabIndex={0}>
          {text}
        </pre>
      ) : null}
      {(!showTabs || tab === "cv") && cvLabel && <p className="v2-body">{t.review.using.replace("{cv}", cvLabel)}</p>}
      <div className="flex flex-wrap gap-2">
        {showTabs && tab === "message" && (
          <Button size="sm" variant="secondary" onClick={() => void navigator.clipboard.writeText(message).then(() => toast.success(prepCopy.copied)).catch(() => undefined)}>
            <Copy aria-hidden /> {prepCopy.copy}
          </Button>
        )}
        {(tab === "cv" || !showTabs) && versionId && (
          <>
            <Button size="sm" variant="secondary" asChild>
              <a href={`${p.cvBase}/${versionId}/export?format=pdf`}>{prepCopy.pdf}</a>
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <a href={`${p.cvBase}/${versionId}/export?format=docx`}>{prepCopy.word}</a>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link href={p.cvBase}>{prepCopy.edit}</Link>
            </Button>
          </>
        )}
        {(tab === "cv" || !showTabs) && !versionId && picked?.kind === "file" && (
          <Button size="sm" variant="secondary" asChild>
            <a href={`${p.cvBase}/file`}>
              <Download aria-hidden /> {t.review.download}
            </a>
          </Button>
        )}
      </div>

      {email ? (
        <div className="flex flex-col gap-2">
          <p className="v2-meta">{t.email.note}</p>
          <p className="v2-label">{t.email.to.replace("{email}", email)}</p>
          <p className="v2-body">{t.email.step1}</p>
          {pdfHref && (
            <Button variant="secondary" size="sm" className="self-start" asChild>
              <a href={pdfHref}>
                <Download aria-hidden /> {t.email.download}
              </a>
            </Button>
          )}
          <p className="v2-body">{t.email.step2}</p>
          {hasLink && listingHref && (
            <Button variant="link" className="self-start" asChild>
              <a href={listingHref} target="_blank" rel="noopener" onClick={() => void record()}>
                {t.email.orListing}
              </a>
            </Button>
          )}
        </div>
      ) : hasLink ? (
        <p className="v2-meta">{t.review.listingNote}</p>
      ) : (
        <p className="v2-meta" role="status">
          {t.review.noLink.replace("{company}", p.job.company)}
        </p>
      )}

      <DialogFooter>
        {p.onBack ? (
          <Button variant="secondary" onClick={p.onBack}>
            {t.dialog.back}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => p.onOpenChange(false)}>
            {t.dialog.close}
          </Button>
        )}
        {email ? (
          <Button asChild>
            <a href={mailtoHref(email, t.email.subject.replace("{title}", p.job.title), message)} onClick={() => void record()}>
              <Mail aria-hidden /> {t.email.open}
            </a>
          </Button>
        ) : hasLink && listingHref ? (
          <Button asChild>
            <a href={listingHref} target="_blank" rel="noopener" onClick={() => void record()}>
              <ExternalLink aria-hidden /> {t.review.openListing}
            </a>
          </Button>
        ) : (
          <Button onClick={p.onMarkApplied}>{t.review.markApplied}</Button>
        )}
      </DialogFooter>
    </div>
  );
}
