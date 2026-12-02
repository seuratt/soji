"use client";

import * as React from "react";
import { Copy, Loader2, ScrollText, Sparkles } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Textarea } from "@/components/app/v2/ui/field";
import { AiChangeList, type AiChangeItem } from "@/components/app/v2/ui/ai-change-list";
import { GapCard, type GapValue } from "@/components/app/v2/ui/gap-card";
import { AiCostConfirm } from "@/components/app/v2/ui/ai-cost-confirm";
import { toast } from "@/components/app/v2/ui/toast";
import { decideCvChange, prepareForJob, saveJobPrepGaps, saveJobPrepText } from "@/app/actions/app-job-prep";
import { AI_UI_COPY, fillAi } from "@/lib/app/copy-ai-ui";
import type { AiChange } from "@/lib/app/ai/changes";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { JobPrepState } from "./use-job-prep";

type UI = (typeof AI_UI_COPY)["en"];
type Errors = (typeof JOBPREP_COPY)["en"]["errors"];
type PrepRow = NonNullable<JobPrepState["prep"]>;
type Usage = JobPrepState["usage"];
type Letter = JobPrepState["letter"];

/** AI change → card: the field's name, before/after, and the AI's reason or what kind of change it is (never invented). */
export function changeItems(changes: AiChange[], declined: string[], ui: UI, context: "job" | "cv" = "job"): AiChangeItem[] {
  const kind = context === "job" ? ui.changes.kind : ui.changes.kindCv;
  return changes.map((c) => ({
    id: c.id,
    title: c.field === "bullets" ? fillAi(ui.changes.fields.bullets, { role: c.roleLabel ?? "" }) : ui.changes.fields[c.field],
    before: c.before,
    after: c.after,
    why: c.why ?? kind[c.field],
    accepted: !declined.includes(c.id),
  }));
}

/**
 * Review of a job-tailored CV (APP-557, A2 + A3): the change list with accept/decline per field (the original CV never
 * changes), the checker score before → after, the gaps with "Sim, onde usei" / "Não", and "Gerar de novo com isto" with its
 * cost said first.
 */
export function PrepCvReview({ prep, ui, cost, usage, paused, jobRef, onRegenerated, errors }: { prep: PrepRow; ui: UI; cost: string; usage: Usage | null; paused: boolean; jobRef: string; onRegenerated: () => void; errors: Errors }) {
  const [review, setReview] = React.useState(prep.review);
  const [busy, setBusy] = React.useState<string | null>(null);
  const decide = (id: string, accept: boolean) => {
    if (!review) return;
    setBusy(id);
    // Optimistic: the card shows the choice at once; the server rebuilds the version and the score.
    setReview({ ...review, declined: accept ? review.declined.filter((x) => x !== id) : [...review.declined, id] });
    void decideCvChange(review.versionId, id, accept)
      .catch(() => null)
      .then((r) => {
        setBusy(null);
        if (r) setReview(r);
        else {
          setReview(review);
          toast.error(ui.changes.error);
        }
      });
  };

  const [answers, setAnswers] = React.useState<Record<string, GapValue>>(() => Object.fromEntries(prep.gapAnswers.map((a) => [a.requirement, { has: a.has, where: a.where }])));
  const commit = (next: Record<string, GapValue>) =>
    void saveJobPrepGaps(prep.id, Object.entries(next).filter(([, v]) => v.has !== null).map(([requirement, v]) => ({ requirement, has: v.has === true, where: v.where })))
      .then((r) => (r.ok ? toast.success(ui.gaps.saved) : r.error === "contact_in_text" ? toast.error(errors.contact_in_text) : toast.error(ui.changes.error)))
      .catch(() => undefined);
  const confirmed = Object.values(answers).filter((v) => v.has === true && v.where.trim()).length;
  const [asking, setAsking] = React.useState(false);
  const [pending, start] = React.useTransition();
  const regenRef = React.useRef<HTMLButtonElement>(null);
  const regenerate = () =>
    start(async () => {
      const r = await prepareForJob({ jobRef, consent: true, regenerateFrom: prep.id }).catch(() => null);
      if (r?.ok) onRegenerated();
      else toast.error(r ? errors[r.error] : ui.changes.error);
    });

  return (
    <div className="v2-ai-block">
      {prep.confirmed.length > 0 && <p className="v2-meta">{fillAi(ui.gaps.used, { list: prep.confirmed.map((c) => c.requirement).join(", ") })}</p>}
      {review && (
        <section className="v2-ai-block" aria-label={ui.changes.title}>
          <h3 className="v2-heading">{ui.changes.title}</h3>
          <p className="v2-meta">{ui.changes.hint}</p>
          {review.score !== null && review.parentScore !== null && <p className="v2-label num">{fillAi(ui.changes.score, { from: review.parentScore, to: review.score })}</p>}
          <AiChangeList items={changeItems(review.changes, review.declined, ui)} labels={ui.changes} onDecide={decide} busy={busy} />
        </section>
      )}
      {prep.gaps.length > 0 && (
        <section className="v2-ai-block" aria-label={ui.gaps.title}>
          <h3 className="v2-heading">{ui.gaps.title}</h3>
          <p className="v2-meta">{ui.gaps.hint}</p>
          {prep.gaps.map((g) => (
            <GapCard
              key={g.requirement}
              question={g.question || fillAi(ui.gaps.ask, { req: g.requirement })}
              why={g.why}
              value={answers[g.requirement] ?? { has: null, where: "" }}
              labels={ui.gaps}
              onChange={(v) => setAnswers((a) => ({ ...a, [g.requirement]: v }))}
              onCommit={(v) => {
                const next = { ...answers, [g.requirement]: v };
                setAnswers(next);
                commit(next);
              }}
            />
          ))}
          {asking ? (
            <AiCostConfirm
              title={ui.gaps.regen}
              body={ui.gaps.regenBody}
              cost={cost}
              confirmLabel={ui.gaps.regenOk}
              cancelLabel={ui.confirm.cancel}
              loading={pending}
              disabledReason={paused ? ui.cost.paused : (usage?.left ?? 0) <= 0 ? ui.cost.none : undefined}
              onConfirm={regenerate}
              onCancel={() => {
                setAsking(false);
                requestAnimationFrame(() => regenRef.current?.focus());
              }}
            />
          ) : (
            <Button ref={regenRef} variant="secondary" className="self-start" disabledReason={confirmed ? undefined : ui.gaps.regenNone} onClick={() => setAsking(true)}>
              <Sparkles aria-hidden /> {ui.gaps.regen}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

/** The short message (or the letter), editable; saved on blur, copied as edited. */
export function MessageEditor({ prepId, value, onChange, ui, label, max }: { prepId: string; value: string; onChange: (v: string) => void; ui: UI; label: string; max: number }) {
  const saved = React.useRef(value);
  return (
    <Field label={label} hint={ui.message.hint}>
      <Textarea
        rows={8}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (value.trim() === saved.current.trim() || !value.trim()) return;
          saved.current = value;
          void saveJobPrepText(prepId, value)
            .then((r) => r.ok && toast.success(ui.message.saved))
            .catch(() => undefined);
        }}
      />
    </Field>
  );
}

/**
 * "Fazer carta de apresentação completa" (APP-557, A4): the cost first, then the real queue states; failed → "Não contou para
 * o teu limite" + retry; ready → the letter, editable, with Copy. The person's CV is not changed.
 */
export function LetterBlock({ jobRef, versionId, language, letter, ui, cost, usable, onRequested, errors }: { jobRef: string; versionId: string | null; language: string | null; letter: Letter; ui: UI; cost: string; usable: boolean; onRequested: () => void; errors: Errors }) {
  const [asking, setAsking] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [text, setText] = React.useState<string | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const ask = () =>
    start(async () => {
      const r = await prepareForJob({ jobRef, versionId, consent: true, kind: "LETTER", language }).catch(() => null);
      if (r?.ok) {
        setAsking(false);
        onRequested();
      } else toast.error(r ? errors[r.error] : ui.changes.error);
    });
  const status = letter?.status;
  if (status === "QUEUED" || status === "RUNNING")
    return (
      <p className="v2-body inline-flex items-center gap-2" role="status">
        <Loader2 className="v2-spin size-4 text-v2-brand" aria-hidden /> {status === "QUEUED" ? ui.letter.queued : ui.letter.running}
      </p>
    );
  if (status === "READY" && letter?.letter) {
    const value = text ?? letter.letter;
    return (
      <div className="v2-ai-block">
        <MessageEditor prepId={letter.id} value={value} onChange={setText} ui={ui} label={ui.letter.title} max={4000} />
        <Button size="sm" variant="secondary" className="self-start" onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success(ui.letter.copied)).catch(() => undefined)}>
          <Copy aria-hidden /> {ui.letter.copy}
        </Button>
      </div>
    );
  }
  return (
    <div className="v2-ai-block">
      {status === "FAILED" && (
        <p className="v2-meta" role="status">
          {ui.letter.failed}
        </p>
      )}
      {asking ? (
        <AiCostConfirm
          title={ui.letter.cta}
          body={ui.letter.body}
          cost={cost}
          confirmLabel={ui.letter.ok}
          cancelLabel={ui.confirm.cancel}
          loading={pending}
          disabledReason={usable ? undefined : cost}
          onConfirm={ask}
          onCancel={() => {
            setAsking(false);
            requestAnimationFrame(() => triggerRef.current?.focus());
          }}
        />
      ) : (
        <Button ref={triggerRef} variant="secondary" className="self-start" onClick={() => setAsking(true)}>
          <ScrollText aria-hidden /> {status === "FAILED" ? ui.letter.retry : ui.letter.cta}
        </Button>
      )}
    </div>
  );
}
