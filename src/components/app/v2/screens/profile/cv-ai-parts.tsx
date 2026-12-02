"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2, Pencil, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { AiChangeList } from "@/components/app/v2/ui/ai-change-list";
import { AiCostConfirm } from "@/components/app/v2/ui/ai-cost-confirm";
import { toast } from "@/components/app/v2/ui/toast";
import { decideCvChange } from "@/app/actions/app-job-prep";
import { createCvWithAi, requestCvAi, type CvAiActionError } from "@/app/actions/app-cv-ai";
import { AI_UI_COPY, fillAi } from "@/lib/app/copy-ai-ui";
import { changeItems } from "@/components/app/v2/screens/jobs/apply-review-ai";
import type { CreateAnswers } from "@/lib/app/cv-ai/core";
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

export type CreatePrefill = {
  targetRole: string;
  experience: { company: string; title: string; start: string; end: string; did: string }[];
  education: { school: string; course: string; year: string }[];
  skills: string;
  languages: string;
};
type Exp = { company: string; title: string; start: string; end: string; did: string; results: string };
type Edu = { school: string; course: string; year: string };
export type CreateDraft = { targetRole: string; years: string; exps: Exp[]; edus: Edu[]; skills: string; languages: string };
const STEPS = ["role", "experience", "education", "skills", "languages", "review"] as const;
type Step = (typeof STEPS)[number];
export type CreateStep = Step;
const DRAFT_KEY = "soji-cv-create-draft";
const emptyExp = (): Exp => ({ company: "", title: "", start: "", end: "", did: "", results: "" });
const emptyEdu = (): Edu => ({ school: "", course: "", year: "" });

export function draftFromPrefill(p: CreatePrefill | null | undefined): CreateDraft {
  return {
    targetRole: p?.targetRole ?? "",
    years: "",
    exps: p?.experience.length ? p.experience.map((e) => ({ ...e, results: "" })) : [emptyExp()],
    edus: p?.education.length ? p.education : [emptyEdu()],
    skills: p?.skills ?? "",
    languages: p?.languages ?? "",
  };
}

/** The draft as guided answers (one per section question), in the person's words; empty entries are left out. */
export function draftAnswers(d: CreateDraft, ui: UI): CreateAnswers {
  const k = ui.cv.create;
  const line = (label: string, v: string) => (v.trim() ? `${label.replace(/[?¿:]+$/, "").replace(/^¿/, "")}: ${v.trim()}` : "");
  const answers: CreateAnswers["answers"] = [];
  if (d.years.trim()) answers.push({ section: "summary", question: k.years, answer: d.years.trim() });
  for (const e of d.exps) {
    const text = [line(k.company, e.company), line(k.jobTitle, e.title), line(k.start, e.start), line(k.end, e.end), line(k.did, e.did), line(k.results, e.results)].filter(Boolean).join("\n");
    if (e.company.trim() || e.title.trim() || e.did.trim()) answers.push({ section: "experience", question: k.steps.experience, answer: text.slice(0, 2000) });
  }
  for (const e of d.edus) {
    const text = [line(k.school, e.school), line(k.course, e.course), line(k.year, e.year)].filter(Boolean).join("\n");
    if (text) answers.push({ section: "education", question: k.steps.education, answer: text.slice(0, 2000) });
  }
  if (d.skills.trim()) answers.push({ section: "skills", question: k.skills, answer: d.skills.trim().slice(0, 2000) });
  if (d.languages.trim()) answers.push({ section: "languages", question: k.languages, answer: d.languages.trim().slice(0, 2000) });
  if (!answers.length) answers.push({ section: "summary", question: k.targetRole, answer: d.targetRole.trim() });
  return { targetRole: d.targetRole.trim().slice(0, 160), answers: answers.slice(0, 40) };
}

function readDraft(): CreateDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const d = raw ? (JSON.parse(raw) as CreateDraft) : null;
    return d && Array.isArray(d.exps) && Array.isArray(d.edus) ? d : null;
  } catch {
    return null;
  }
}
const writeDraft = (d: CreateDraft | null) => {
  try {
    if (d) window.localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* private window or blocked storage: the form still works, only the draft is not kept */
  }
};

/**
 * "Criar o meu CV" (APP-558, A5): guided steps per section (role, experience, education, skills, languages, review), filled
 * from the profile, with a local draft. Each step is a real form: native validation through the v2 Field (the first
 * invalid control gets focus), and focus goes to the step title on every move. The last step says the cost and queues CREATE.
 */
export function CreateCvSheet({ open, onOpenChange, ui, c, prefill, cost, usable, paused, step: stepProp, onStep }: { open: boolean; onOpenChange: (o: boolean) => void; ui: UI; c: C; prefill: CreatePrefill | null | undefined; cost: string; usable: boolean; paused: boolean; consented?: boolean; step?: CreateStep; onStep?: (s: CreateStep) => void }) {
  const router = useRouter();
  const k = ui.cv.create;
  const [draft, setDraft] = React.useState<CreateDraft>(() => draftFromPrefill(prefill));
  // The step can live in the caller (it survives a remount of this sheet); otherwise here.
  const [ownStep, setOwnStep] = React.useState<Step>("role");
  const step = stepProp ?? ownStep;
  const setStep = onStep ?? setOwnStep;
  const [restored, setRestored] = React.useState(false);
  const [consent, setConsent] = React.useState(false);
  const [askConsent, setAskConsent] = React.useState(false);
  const [pending, start] = React.useTransition();
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  // Restore the local draft once, when the sheet first opens on this device.
  React.useEffect(() => {
    if (!open || restored) return;
    const id = window.setTimeout(() => {
      setRestored(true);
      const d = readDraft();
      if (d) {
        setDraft(d);
        toast(k.draftBack);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, restored, k.draftBack]);
  React.useEffect(() => {
    if (restored) writeDraft(draft);
  }, [draft, restored]);
  const idx = STEPS.indexOf(step);
  const go = (s: Step) => {
    setStep(s);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: false }));
  };
  const set = <K extends keyof CreateDraft>(key: K, v: CreateDraft[K]) => setDraft((d) => ({ ...d, [key]: v }));
  const setExp = (i: number, patch: Partial<Exp>) => set("exps", draft.exps.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const setEdu = (i: number, patch: Partial<Edu>) => set("edus", draft.edus.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const submit = (withConsent = false) =>
    start(async () => {
      const r = await createCvWithAi(draftAnswers(draft, ui), { consent: withConsent || consent }).catch(() => null);
      if (r?.ok) {
        writeDraft(null);
        toast.success(k.queued);
        onOpenChange(false);
        router.refresh();
      } else if (r && !r.ok && r.error === "consent") setAskConsent(true);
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
            <p className="v2-meta" aria-live="polite">
              {k.draftSaved}
            </p>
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
                      <Field label={k.start} hint={k.startHint} required invalidMessage={k.required}>
                        <Input value={e.start} maxLength={20} onChange={(x) => setExp(i, { start: x.target.value })} />
                      </Field>
                      <Field label={k.end} hint={k.endHint}>
                        <Input value={e.end} maxLength={20} onChange={(x) => setExp(i, { end: x.target.value })} />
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
                  <div className="flex flex-col gap-0.5">
                    <dt className="v2-label">{k.targetRole}</dt>
                    <dd className="v2-body text-v2-fg-2">{draft.targetRole.trim() || k.empty}</dd>
                  </div>
                  {draftAnswers(draft, ui).answers.map((a, i) => (
                    <div key={i} className="flex flex-col gap-0.5">
                      <dt className="v2-label">{a.question}</dt>
                      <dd className="v2-body whitespace-pre-wrap text-v2-fg-2">{a.answer || k.empty}</dd>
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
                    body={c.ai.consent.body}
                    cost={cost}
                    confirmLabel={c.ai.consent.ok}
                    cancelLabel={ui.confirm.cancel}
                    loading={pending}
                    onConfirm={() => {
                      setConsent(true);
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
export function CvAiReview({ v, ui, cost, usable, paused, canEdit }: { v: VersionRow; ui: UI; cost: string; usable: boolean; paused: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [review, setReview] = React.useState(v.review ?? null);
  const [score, setScore] = React.useState(v.score);
  const [busy, setBusy] = React.useState<string | null>(null);
  const decide = (id: string, accept: boolean) => {
    if (!review) return;
    setBusy(id);
    const before = review;
    setReview({ ...review, declined: accept ? review.declined.filter((x) => x !== id) : [...review.declined, id] });
    void decideCvChange(v.id, id, accept)
      .catch(() => null)
      .then((r) => {
        setBusy(null);
        if (!r) {
          setReview(before);
          return void toast.error(ui.changes.error);
        }
        setReview({ changes: r.changes, declined: r.declined });
        setScore(r.score);
        router.refresh();
      });
  };
  const questions = v.questions ?? [];
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const filled = questions.filter((q) => answers[q.id]?.trim()).map((q) => ({ question: q.bullet ? `${q.question} («${q.bullet}»)` : q.question, answer: answers[q.id]!.trim() }));
  const [asking, setAsking] = React.useState(false);
  const [pending, start] = React.useTransition();
  const regen = () =>
    start(async () => {
      const r = await requestCvAi(v.id, "REVIEW", null, { answers: filled, consent: true }).catch(() => null);
      if (r?.ok) {
        setAsking(false);
        toast.success(ui.states.queued);
        router.refresh();
      } else toast.error(ui.changes.error);
    });
  return (
    <div className="v2-ai-block">
      {review && (
        <section className="v2-ai-block" aria-label={ui.changes.title}>
          {score !== null && v.parentScore !== null && <p className="v2-label num">{fillAi(ui.changes.score, { from: v.parentScore, to: score })}</p>}
          <p className="v2-meta">{ui.changes.hint}</p>
          <AiChangeList items={changeItems(review.changes, review.declined, ui, v.source === "AI_JOB" ? "job" : "cv")} labels={ui.changes} onDecide={canEdit ? decide : () => undefined} busy={busy} />
        </section>
      )}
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
              body={ui.cv.questions.regenBody}
              cost={cost}
              confirmLabel={ui.cv.improve.ok}
              cancelLabel={ui.confirm.cancel}
              loading={pending}
              disabledReason={paused ? ui.cost.paused : usable ? undefined : ui.cost.none}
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
export function CreatedReady({ ui, onOpen }: { ui: UI; onOpen: () => void }) {
  return (
    <div className="v2-ai-cost mb-3" role="status">
      <p className="v2-body">{ui.cv.create.ready}</p>
      <Button size="sm" className="self-start" onClick={onOpen}>
        <Pencil aria-hidden /> {ui.cv.create.openEditor}
      </Button>
    </div>
  );
}

