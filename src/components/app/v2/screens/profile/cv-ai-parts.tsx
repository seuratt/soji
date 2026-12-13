"use client";

import * as React from "react";
import { useShownConsent } from "@/components/app/v2/hooks/use-shown-consent";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2, Pencil, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { AiChangeList } from "@/components/app/v2/ui/ai-change-list";
import { AiCostConfirm } from "@/components/app/v2/ui/ai-cost-confirm";
import { toast } from "@/components/app/v2/ui/toast";
import { createCvWithAi, requestCvAi, type CvAiActionError } from "@/app/actions/app-cv-ai";
import { AI_UI_COPY, fillAi } from "@/lib/app/copy-ai-ui";
import { ChangesBlock, changeItems, changeLabels, useChangeReview, useFlags } from "@/components/app/v2/screens/jobs/apply-review-ai";
import { FlagNote, FlagNotice, NotVerifiedLine } from "@/components/app/v2/ui/flag-note";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { draftKey } from "@/components/app/v2/hooks/cv-drafts";
import { draftAnswers, draftFromPrefill, draftSummary, formatMonthInput, emptyEdu, emptyExp, MONTH_RE, STEPS, toMonth, type CreateDraft, type CreatePrefill, type CreateStep, type Edu, type Exp, type Step } from "@/lib/app/ai/create-draft";
export type { CreatePrefill, CreateStep } from "@/lib/app/ai/create-draft";
export { draftAnswers } from "@/lib/app/ai/create-draft";
export { clearCvDrafts, draftKey } from "@/components/app/v2/hooks/cv-drafts";
import type { VersionRow } from "@/lib/app/cv-rows";
import type { CV_COPY } from "@/lib/app/copy-cv";

type UI = (typeof AI_UI_COPY)["en"];
type C = (typeof CV_COPY)["en"];

/** APP-558 (A5) · no CV yet: the two ways to get one, side by side. */
export function CvStartChoices({ ui, onUpload, onCreate, canEdit }: { ui: UI; onUpload: () => void; onCreate: () => void; canEdit: boolean }) {
  const id = React.useId();
  return (
    <div className="v2-panel flex flex-col gap-4" role="group" aria-labelledby={id}>
      <div className="flex flex-col gap-1">
        <h3 id={id} className="v2-heading">
          {ui.cv.emptyTitle}
        </h3>
        <p className="v2-body text-v2-fg-2">{ui.cv.emptyBody}</p>
      </div>
      {canEdit && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="v2-ai-choice" onClick={onUpload}>
            <span className="v2-label inline-flex items-center gap-2">
              <Upload aria-hidden /> {ui.noCv.upload}
            </span>
            <span className="v2-meta">{ui.noCv.uploadDesc}</span>
          </button>
          <button type="button" className="v2-ai-choice" onClick={onCreate}>
            <span className="v2-label inline-flex items-center gap-2">
              <FilePlus2 aria-hidden /> {ui.noCv.create}
            </span>
            <span className="v2-meta">{ui.noCv.createDesc}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** "Criar o meu CV" in progress (real queue state) or failed ("Não contou para o teu limite" + retry). */
export function CreatingBanner({ ui, state, paused, onRetry }: { ui: UI; state: { status: string; error: string | null }; paused: boolean; onRetry: () => void }) {
  if (state.status === "FAILED")
    return (
      <div className="v2-ai-cost mb-3" role="status">
        <p className="v2-body">{ui.cv.create.failed}</p>
        <Button size="sm" variant="secondary" className="self-start" onClick={onRetry}>
          {ui.cv.create.retry}
        </Button>
      </div>
    );
  return (
    <p className="v2-body mb-3 inline-flex items-center gap-2" role="status">
      <Loader2 className="v2-spin size-4 text-v2-brand" aria-hidden /> {paused && state.status === "QUEUED" ? ui.cost.paused : ui.cv.create.queued}
    </p>
  );
}

// ── Create my CV ───────────────────────────────────────────────────────────────────────────────────────────────────

function readDraft(key: string): CreateDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    const d = raw ? (JSON.parse(raw) as CreateDraft) : null;
    return d && Array.isArray(d.exps) && Array.isArray(d.edus) ? { ...d, exps: d.exps.map((e) => ({ ...e, start: toMonth(e.start), end: toMonth(e.end) })) } : null;
  } catch {
    return null;
  }
}
const writeDraft = (key: string, d: CreateDraft | null) => {
  try {
    if (d) window.localStorage.setItem(key, JSON.stringify(d));
    else window.localStorage.removeItem(key);
  } catch {
    /* private window or blocked storage: the form still works, only the draft is not kept */
  }
};

/**
 * "Criar o meu CV" (APP-558, A5): guided steps per section (role, experience, education, skills, languages, review), filled
 * from the profile, with a local draft. Each step is a real form: native validation through the v2 Field (the first
 * invalid control gets focus), and focus goes to the step title on every move. The last step says the cost and queues CREATE.
 */
export function CreateCvSheet({
  open,
  onOpenChange,
  ui,
  c,
  prefill,
  cost,
  usable,
  paused,
  consentVersion,
  consentBody,
  step: stepProp,
  onStep,
  accountKey,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ui: UI;
  c: C;
  prefill: CreatePrefill | null | undefined;
  cost: string;
  usable: boolean;
  paused: boolean;
  consented?: boolean;
  /** R4-M1/L4 · the JOB-PREP consent text (what the server stores for "Criar o meu CV") and its version. */
  consentVersion?: string | null;
  consentBody?: string;
  step?: CreateStep;
  onStep?: (s: CreateStep) => void;
  /** The account the draft belongs to (QA I4). */
  accountKey: string;
}) {
  const key = draftKey(accountKey);
  const router = useRouter();
  const k = ui.cv.create;
  const [draft, setDraft] = React.useState<CreateDraft>(() => draftFromPrefill(prefill));
  // The step can live in the caller (it survives a remount of this sheet); otherwise here.
  const [ownStep, setOwnStep] = React.useState<Step>("role");
  const step = stepProp ?? ownStep;
  const setStep = onStep ?? setOwnStep;
  const [restored, setRestored] = React.useState(false);
  // QA I4: saved only after the person edits something (never the profile prefill on open); the line says when it is.
  const [dirty, setDirty] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const shownConsent = useShownConsent(consentVersion);
  const [askConsent, setAskConsent] = React.useState(false);
  const [pending, start] = React.useTransition();
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  // Restore the local draft once, when the sheet first opens on this device.
  React.useEffect(() => {
    if (!open || restored) return;
    const id = window.setTimeout(() => {
      setRestored(true);
      const d = readDraft(key);
      if (d) {
        setDraft(d);
        setSaved(true);
        toast(k.draftBack);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, restored, k.draftBack, key]);
  React.useEffect(() => {
    if (!restored || !dirty) return;
    writeDraft(key, draft);
    const id = window.setTimeout(() => setSaved(true), 0);
    return () => window.clearTimeout(id);
  }, [draft, restored, dirty, key]);
  const clearDraft = () => {
    writeDraft(key, null);
    setDirty(false);
    setSaved(false);
    setDraft(draftFromPrefill(prefill));
    toast(k.draftCleared);
  };
  const idx = STEPS.indexOf(step);
  const go = (s: Step) => {
    setStep(s);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: false }));
  };
  const set = <K extends keyof CreateDraft>(field: K, v: CreateDraft[K]) => {
    setDirty(true);
    setDraft((d) => ({ ...d, [field]: v }));
  };
  const setExp = (i: number, patch: Partial<Exp>) => set("exps", draft.exps.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const setEdu = (i: number, patch: Partial<Edu>) => set("edus", draft.edus.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const submit = (withConsent = false) =>
    start(async () => {
      // R4-M1 · the version of the text the dialog showed (or the one ticked before), never a bare true.
      const r = await createCvWithAi(draftAnswers(draft, ui), { consentVersion: withConsent ? (consentVersion ?? null) : shownConsent.version }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (r?.ok) {
        writeDraft(key, null);
        toast.success(k.queued);
        onOpenChange(false);
        router.refresh();
      } else if (r && !r.ok && r.error === "consent") {
        // The text changed since it was shown: fresh page data (new text and version), then ask again.
        if (withConsent) router.refresh();
        shownConsent.set(false);
        setAskConsent(true);
      }
      else toast.error(r && !r.ok ? (c.ai.errors[r.error as CvAiActionError] ?? c.errors.invalid) : c.ai.errors.rate_limited);
    });
  const stepName = k.steps[step];
  const onNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (idx < STEPS.length - 1) go(STEPS[idx + 1]!);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{k.title}</SheetTitle>
          <SheetDescription>{k.body}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <form id="cv-create-step" onSubmit={onNext} className="flex flex-col gap-4">
            <h3 ref={titleRef} tabIndex={-1} className="v2-heading outline-none">
              {fillAi(k.stepOf, { n: idx + 1, total: STEPS.length, name: stepName })}
            </h3>
            {saved && (
              <div className="flex flex-wrap items-center gap-2" aria-live="polite">
                <p className="v2-meta">{k.draftSaved}</p>
                <Button type="button" variant="link" size="sm" onClick={clearDraft}>
                  {k.draftClear}
                </Button>
              </div>
            )}
            {step === "role" && (
              <>
                {prefill?.targetRole ? <p className="v2-meta">{k.prefilled}</p> : null}
                <Field label={k.targetRole} hint={k.targetRoleHint} required invalidMessage={k.required}>
                  <Input value={draft.targetRole} maxLength={160} onChange={(e) => set("targetRole", e.target.value)} />
                </Field>
                <Field label={k.years}>
                  <Input inputMode="numeric" value={draft.years} maxLength={20} onChange={(e) => set("years", e.target.value)} />
                </Field>
              </>
            )}
            {step === "experience" && (
              <>
                {draft.exps.map((e, i) => (
                  <fieldset key={i} className="v2-gap-card">
                    <legend className="v2-label">{fillAi(k.expN, { n: i + 1 })}</legend>
                    <Field label={k.company} required invalidMessage={k.required}>
                      <Input value={e.company} maxLength={120} onChange={(x) => setExp(i, { company: x.target.value })} />
                    </Field>
                    <Field label={k.jobTitle} required invalidMessage={k.required}>
                      <Input value={e.title} maxLength={120} onChange={(x) => setExp(i, { title: x.target.value })} />
                    </Field>
                    <div className="grid gap-3 self-stretch sm:grid-cols-2">
                      <Field label={k.start} hint={k.startHint} required invalidMessage={k.dateInvalid}>
                        <Input value={e.start} maxLength={7} inputMode="numeric" autoComplete="off" placeholder={k.startHint.split(",")[0]} pattern={MONTH_RE.source} onChange={(x) => setExp(i, { start: formatMonthInput(x.target.value) })} onBlur={(x) => setExp(i, { start: formatMonthInput(x.target.value, true) })} />
                      </Field>
                      <Field label={k.end} hint={k.endHint} invalidMessage={k.dateInvalid}>
                        <Input value={e.end} maxLength={7} inputMode="numeric" autoComplete="off" placeholder={k.startHint.split(",")[0]} pattern={MONTH_RE.source} onChange={(x) => setExp(i, { end: formatMonthInput(x.target.value) })} onBlur={(x) => setExp(i, { end: formatMonthInput(x.target.value, true) })} />
                      </Field>
                    </div>
                    <Field label={k.did} hint={k.didHint} required invalidMessage={k.required}>
                      <Textarea rows={4} value={e.did} maxLength={1200} onChange={(x) => setExp(i, { did: x.target.value })} />
                    </Field>
                    <Field label={k.results} hint={k.resultsHint}>
                      <Textarea rows={3} value={e.results} maxLength={600} onChange={(x) => setExp(i, { results: x.target.value })} />
                    </Field>
                    {draft.exps.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => set("exps", draft.exps.filter((_, j) => j !== i))}>
                        <Trash2 aria-hidden /> {k.removeExp}
                      </Button>
                    )}
                  </fieldset>
                ))}
                {draft.exps.length < 8 && (
                  <Button type="button" variant="secondary" className="self-start" onClick={() => set("exps", [...draft.exps, emptyExp()])}>
                    <Plus aria-hidden /> {k.addExp}
                  </Button>
                )}
              </>
            )}
            {step === "education" && (
              <>
                {draft.edus.map((e, i) => (
                  <fieldset key={i} className="v2-gap-card">
                    <legend className="v2-label">{`${k.steps.education} ${i + 1}`}</legend>
                    <Field label={k.school}>
                      <Input value={e.school} maxLength={160} onChange={(x) => setEdu(i, { school: x.target.value })} />
                    </Field>
                    <Field label={k.course}>
                      <Input value={e.course} maxLength={160} onChange={(x) => setEdu(i, { course: x.target.value })} />
                    </Field>
                    <Field label={k.year}>
                      <Input inputMode="numeric" value={e.year} maxLength={10} onChange={(x) => setEdu(i, { year: x.target.value })} />
                    </Field>
                  </fieldset>
                ))}
                {draft.edus.length < 4 && (
                  <Button type="button" variant="secondary" className="self-start" onClick={() => set("edus", [...draft.edus, emptyEdu()])}>
                    <Plus aria-hidden /> {k.addEdu}
                  </Button>
                )}
              </>
            )}
            {step === "skills" && (
              <Field label={k.skills} hint={k.skillsHint}>
                <Textarea rows={4} value={draft.skills} maxLength={1000} onChange={(e) => set("skills", e.target.value)} />
              </Field>
            )}
            {step === "languages" && (
              <Field label={k.languages} hint={k.languagesHint}>
                <Input value={draft.languages} maxLength={300} onChange={(e) => set("languages", e.target.value)} />
              </Field>
            )}
            {step === "review" && (
              <>
                <p className="v2-meta">{k.reviewHint}</p>
                <dl className="flex flex-col gap-3">
                  {draftSummary(draft, ui).map((b, i) => (
                    <div key={i} className="flex flex-col gap-0.5">
                      <dt className="v2-label">{b.title}</dt>
                      {b.lines.map((l, j) => (
                        <dd key={j} className="v2-body whitespace-pre-wrap text-v2-fg-2">
                          {l}
                        </dd>
                      ))}
                    </div>
                  ))}
                </dl>
                <div className="v2-ai-steps">
                  {STEPS.slice(0, -1).map((s) => (
                    <Button key={s} type="button" size="sm" variant="ghost" onClick={() => go(s)}>
                      <Pencil aria-hidden /> {k.steps[s]}
                    </Button>
                  ))}
                </div>
                {askConsent ? (
                  <AiCostConfirm
                    title={c.ai.consent.title}
                    body={consentBody ?? c.ai.consent.body}
                    cost={cost}
                    confirmLabel={c.ai.consent.ok}
                    cancelLabel={ui.confirm.cancel}
                    loading={pending}
                    onConfirm={() => {
                      shownConsent.set(true);
                      setAskConsent(false);
                      submit(true);
                    }}
                    onCancel={() => setAskConsent(false)}
                  />
                ) : (
                  <AiCostConfirm
                    title={k.submit}
                    cost={cost}
                    confirmLabel={k.submit}
                    cancelLabel={k.back}
                    loading={pending}
                    disabledReason={paused ? ui.cost.paused : usable ? undefined : ui.cost.none}
                    onConfirm={() => submit()}
                    onCancel={() => go(STEPS[idx - 1]!)}
                  />
                )}
              </>
            )}
          </form>
        </SheetBody>
        {step !== "review" && (
          <SheetFooter>
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="secondary" disabled={idx === 0} onClick={() => go(STEPS[idx - 1]!)}>
                {k.back}
              </Button>
              <Button type="submit" form="cv-create-step">
                {k.next}
              </Button>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Improve: per-change review, questions, regenerate ──────────────────────────────────────────────────────────────

/**
 * APP-558 (A6) · inside "O que a IA mudou": the change list with accept/decline per field (the original never changes),
 * then 3–5 questions for real numbers; the answers can make a new improved version (1 preparation, said first).
 */
export function CvAiReview({ v, ui, c, cost, usable, paused, canEdit, consented, consentVersion = null, onEdit }: { v: VersionRow; ui: UI; c: C; cost: string; usable: boolean; paused: boolean; canEdit: boolean; consented: boolean; consentVersion?: string | null; onEdit?: () => void }) {
  // APP-558 · names to confirm in what the AI wrote (CREATE): confirmed one by one, or fixed in the editor.
  const flagState = useFlags("cv", v.id, v.flags, ui.flags.error);
  const router = useRouter();
  const initial = v.review ? { versionId: v.id, ...v.review, score: v.score, parentScore: v.parentScore } : null;
  const state = useChangeReview(initial, ui, () => router.refresh());
  const questions = v.questions ?? [];
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const filled = questions.filter((q) => answers[q.id]?.trim()).map((q) => ({ question: q.bullet ? `${q.question} («${q.bullet}»)` : q.question, answer: answers[q.id]!.trim() }));
  const [asking, setAsking] = React.useState(false);
  // R4-M1 · tied to the version of the text shown; the server stores it only if that version is still current.
  const shownConsent = useShownConsent(consentVersion);
  const consent = shownConsent.checked;
  const setConsent = shownConsent.set;
  const [pending, start] = React.useTransition();
  // QA I2: consent is only what the person ticks here (never sent for them).
  const regen = () =>
    start(async () => {
      const r = await requestCvAi(v.id, "REVIEW", null, { answers: filled, consentVersion: shownConsent.version }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (r?.ok) {
        setAsking(false);
        toast.success(ui.states.queued);
        router.refresh();
      } else if (r && !r.ok && r.error === "consent") {
        router.refresh();
        toast.error(c.ai.errors.consent);
      } else toast.error(r && !r.ok ? (c.ai.errors[r.error] ?? ui.changes.error) : ui.changes.error);
    });
  return (
    <div className="v2-ai-block">
      {canEdit && flagState.flags.length > 0 && <FlagNote flags={flagState.flags} labels={ui.flags} onConfirm={flagState.confirm} busy={flagState.busy} onEdit={onEdit} />}
      <FlagNotice count={flagState.open} labels={ui.flags} />
      {v.notVerified && <NotVerifiedLine text={ui.flags.notVerified} />}
      {canEdit ? (
        <ChangesBlock ui={ui} state={state} context={v.source === "AI_JOB" ? "job" : "cv"} />
      ) : state.review ? (
        <AiChangeList items={changeItems(state.review, ui, "cv")} labels={changeLabels(ui)} onDecide={() => undefined} readOnly />
      ) : null}
      {questions.length > 0 && canEdit && (
        <section className="v2-ai-block" aria-label={ui.cv.questions.title}>
          <h3 className="v2-heading">{ui.cv.questions.title}</h3>
          <p className="v2-meta">{ui.cv.questions.hint}</p>
          {questions.map((q) => (
            <Field key={q.id} label={q.question} hint={q.bullet ? `«${q.bullet}»` : undefined}>
              <Input maxLength={300} value={answers[q.id] ?? ""} placeholder={ui.cv.questions.answer} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
            </Field>
          ))}
          {asking ? (
            <AiCostConfirm
              title={ui.cv.questions.regen}
              body={
                <span className="flex flex-col gap-2">
                  <span>{ui.cv.questions.regenBody}</span>
                  {!consented && <Checkbox label={<span className="v2-meta">{c.ai.consent.body}</span>} checked={consent} onCheckedChange={(x) => setConsent(x === true)} />}
                </span>
              }
              cost={cost}
              confirmLabel={ui.cv.improve.ok}
              cancelLabel={ui.confirm.cancel}
              loading={pending}
              disabledReason={paused ? ui.cost.paused : !usable ? ui.cost.none : consented || consent ? undefined : ui.confirm.consentNeeded}
              onConfirm={regen}
              onCancel={() => setAsking(false)}
            />
          ) : (
            <Button variant="secondary" className="self-start" disabledReason={filled.length ? undefined : ui.cv.questions.none} onClick={() => setAsking(true)}>
              <Sparkles aria-hidden /> {ui.cv.questions.regen}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

/** A Dialog that only says what an AI action will do and what it costs, before it runs (improve). */
export function AiCostDialog({ open, onOpenChange, title, description, body, cost, confirmLabel, cancelLabel, onConfirm, disabledReason }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; body: string; cost: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; disabledReason?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <AiCostConfirm title={title} body={body} cost={cost} confirmLabel={confirmLabel} cancelLabel={cancelLabel} disabledReason={disabledReason} onConfirm={onConfirm} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** The CV the AI just wrote from the answers: open it in the editor; its questions for real numbers sit in "O que a IA mudou". */
export function CreatedReady({ ui, onOpen, flagsOpen = 0 }: { ui: UI; onOpen: () => void; flagsOpen?: number }) {
  return (
    <div className="v2-ai-cost mb-3" role="status">
      <p className="v2-body">{ui.cv.create.ready}</p>
      <FlagNotice count={flagsOpen} labels={ui.flags} />
      <Button size="sm" className="self-start" onClick={onOpen}>
        <Pencil aria-hidden /> {ui.cv.create.openEditor}
      </Button>
    </div>
  );
}

