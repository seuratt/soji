"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip, type ChipTone } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea, focusFirstInvalid } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { toast } from "@/components/app/v2/ui/toast";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { createInterviewSim, submitInterviewSim } from "@/app/actions/app-interview";
import type { Feedback } from "@/lib/app/interview/core";
import type { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { fillC, type PagesCV2Copy } from "@/lib/app/copy-pages-c-v2";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type C = (typeof INTERVIEW_COPY)["en"];
type V = PagesCV2Copy["interview"];
type Status = "DRAFT" | "QUEUED" | "CLAIMED" | "DONE" | "FAILED";

const TYPE = "__type__";
const TONE: Record<Status, ChipTone> = { DRAFT: "warn", QUEUED: "brand", CLAIMED: "brand", DONE: "ok", FAILED: "no" };

/** Pure: saved answers fitted to the questions (QA M6: older rows may have fewer). Tested. */
export function fitAnswers(saved: readonly unknown[] | null, n: number): string[] {
  return Array.from({ length: n }, (_, i) => (typeof saved?.[i] === "string" ? (saved[i] as string) : ""));
}

/** Pure: why "Começar" can't run yet, or null. Tested. */
export function startBlock(o: { canStart: boolean; fromApp: boolean; title: string }, v: V): string | null {
  if (!o.canStart) return v.limitReason;
  if (!o.fromApp && !o.title.trim()) return v.titleNeeded;
  return null;
}

/**
 * Treino de entrevista v2 (APP-532 C): new practice (from an application or a typed job) and the list of practices.
 * Same actions and weekly allowance as v1 (`createInterviewSim`, `allowance`). Free / read-only: one invite (R4).
 */
export function InterviewListScreen({
  c,
  v,
  state,
  apps,
  sims,
  left,
  total,
  credits,
  base,
}: {
  c: C;
  v: V;
  state: "ok" | "off" | "locked";
  apps: { id: string; label: string }[];
  sims: { id: string; title: string; meta: string; status: Status }[];
  left: number;
  total: number;
  credits: number;
  base: string;
}) {
  const header = <PageHeader title={c.title} description={c.intro} />;
  if (state === "off")
    return (
      <>
        {header}
        <EmptyState illustration="prep" title={v.offTitle} body={c.off} />
      </>
    );
  if (state === "locked")
    return (
      <>
        {header}
        <Locked v={v} body={c.locked} />
      </>
    );
  const canStart = left > 0 || credits > 0;
  const meta = [fillC(v.newMeta, { n: left, total }), credits > 0 ? fillC(v.credits, { n: credits }) : null].filter(Boolean).join(" · ");
  return (
    <>
      {header}
      <Section title={c.new}>
        <NewForm c={c} v={v} apps={apps} base={base} canStart={canStart} quota={meta} />
      </Section>
      <Section title={c.list}>
        {sims.length ? (
          <List>
            {sims.map((s) => (
              <Row
                key={s.id}
                href={`${base}/interview/${s.id}`}
                leading={<RowIcon icon={<MessagesSquare />} />}
                title={s.title}
                meta={s.meta}
                trailing={
                  <Chip tone={TONE[s.status] ?? "neutral"} size="sm">
                    {c.status[s.status] ?? s.status}
                  </Chip>
                }
                chevron
              />
            ))}
          </List>
        ) : (
          <p className="v2-meta">{c.none}</p>
        )}
      </Section>
    </>
  );
}

function Locked({ v, body }: { v: V; body: string }) {
  const upgrade = useUpgrade();
  return <EmptyState illustration="prep" title={v.lockedTitle} body={body} primary={{ label: upgrade.trialAvailable ? v.trial : v.plan, onClick: () => upgrade.open() }} />;
}

function NewForm({ c, v, apps, base, canStart, quota }: { c: C; v: V; apps: { id: string; label: string }[]; base: string; canStart: boolean; quota: string }) {
  const router = useRouter();
  const nav = useNavigate();
  const [source, setSource] = React.useState<string>(TYPE);
  const [title, setTitle] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const fromApp = source !== TYPE;
  const block = startBlock({ canStart, fromApp, title }, v);

  return (
    <Panel>
      <form
        className="v2-form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (block || busy) return;
          setBusy(true);
          try {
            const r = await createInterviewSim(fromApp ? { applicationId: source } : { title, company, description: desc });
            if (r.ok && r.id) nav.push(`${base}/interview/${r.id}`);
            else {
              toast.error(r.ok ? c.error : r.error === "limit" ? v.limitReason : c.error);
              setBusy(false);
            }
          } catch {
            toast.error(c.error);
            setBusy(false);
          }
        }}
      >
        <p className="v2-meta v2-iv-quota">{quota}</p>
        {apps.length > 0 && (
          <Field label={v.source} id="iv-source">
            <Select options={[{ value: TYPE, label: v.typeIt }, ...apps.map((a) => ({ value: a.id, label: a.label }))]} value={source} onValueChange={setSource} />
          </Field>
        )}
        {!fromApp && (
          <>
            <div className="v2-form-grid">
              <Field label={c.jobTitle} id="iv-title" required>
                <Input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={c.company} id="iv-company">
                <Input value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
              </Field>
            </div>
            <Field label={c.description} id="iv-desc">
              <Textarea rows={5} value={desc} maxLength={6000} onChange={(e) => setDesc(e.target.value)} />
            </Field>
          </>
        )}
        <div className="v2-form-actions v2-form-actions--start">
          <Button type="submit" loading={busy} disabledReason={block ?? undefined}>
            {c.start}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/**
 * One practice (APP-532 C): answer the questions, wait in the queue, then read the feedback. Same action and rules as
 * v1 (`submitInterviewSim`: at least one answer, weekly allowance).
 */
export function InterviewSessionScreen({
  c,
  v,
  id,
  status,
  title,
  company,
  questions,
  answers: saved,
  feedback,
  maxAnswer,
  back,
}: {
  c: C;
  v: V;
  id: string;
  status: Status;
  title: string;
  company: string | null;
  questions: string[];
  answers: string[] | null;
  feedback: Feedback | null;
  maxAnswer: number;
  back: { href: string; label: string };
}) {
  const header = <PageHeader title={title} description={company ?? undefined} back={back} />;
  if (status === "DRAFT")
    return (
      <>
        {header}
        <AnswerForm c={c} v={v} id={id} questions={questions} saved={saved} maxAnswer={maxAnswer} />
      </>
    );
  if (status !== "DONE" || !feedback)
    return (
      <>
        {header}
        <EmptyState illustration="prep" title={c.status[status] ?? status} body={status === "FAILED" ? c.failed : v.waiting} />
      </>
    );
  return (
    <>
      {header}
      <Section title={c.overall}>
        <Panel>
          <p className="v2-prose v2-prose--pre">{feedback.overall}</p>
        </Panel>
      </Section>
      {questions.map((q, i) => {
        const f = feedback.items[i];
        if (!f) return null;
        return (
          <Section
            key={i}
            title={`${i + 1}. ${q}`}
            action={
              <Chip tone="brand" size="sm">
                {c.score.replace("{n}", String(f.score))}
              </Chip>
            }
          >
            <Panel>
              <div className="v2-iv-fb">
                <div>
                  <p className="v2-label">{v.yourAnswer}</p>
                  <p className="v2-prose v2-prose--pre">{saved?.[i]?.trim() || v.noAnswer}</p>
                </div>
                <div>
                  <p className="v2-label">{c.strengths}</p>
                  <p className="v2-prose v2-prose--pre">{f.strengths}</p>
                </div>
                <div>
                  <p className="v2-label">{c.improve}</p>
                  <p className="v2-prose v2-prose--pre">{f.improve}</p>
                </div>
                <div className="v2-iv-better">
                  <p className="v2-label">{c.better}</p>
                  <p className="v2-prose v2-prose--pre">{f.better}</p>
                </div>
              </div>
            </Panel>
          </Section>
        );
      })}
    </>
  );
}

function AnswerForm({ c, v, id, questions, saved, maxAnswer }: { c: C; v: V; id: string; questions: string[]; saved: string[] | null; maxAnswer: number }) {
  const router = useRouter();
  const [answers, setAnswers] = React.useState<string[]>(() => fitAnswers(saved, questions.length));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [focusTick, setFocusTick] = React.useState(0);
  const formRef = React.useRef<HTMLFormElement>(null);
  // QA M1: focus the invalid answer after the error is in the DOM.
  React.useEffect(() => {
    if (focusTick) focusFirstInvalid(formRef.current);
  }, [focusTick]);
  return (
    <form
      ref={formRef}
      className="v2-form-stack v2-iv-answers"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (answers.every((a) => !a.trim())) {
          setError(true);
          setFocusTick((n) => n + 1);
          return;
        }
        setBusy(true);
        try {
          const r = await submitInterviewSim(id, answers);
          if (r.ok) router.refresh();
          else toast.error(r.error === "limit" ? v.limitReason : c.error);
        } catch {
          toast.error(c.error);
        } finally {
          setBusy(false);
        }
      }}
    >
      {questions.map((q, i) => (
        <Field key={i} label={`${i + 1}. ${q}`} id={`iv-a-${i}`} hint={fillC(v.answerHint, { n: maxAnswer })} error={error && i === 0 ? v.emptyAnswers : undefined}>
          <Textarea
            rows={6}
            maxLength={maxAnswer}
            value={answers[i]}
            onChange={(e) => {
              setError(false);
              setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)));
            }}
          />
        </Field>
      ))}
      <div className="v2-form-actions v2-form-actions--start">
        <Button type="submit" loading={busy} loadingLabel={c.sending}>
          {c.submit}
        </Button>
      </div>
    </form>
  );
}
