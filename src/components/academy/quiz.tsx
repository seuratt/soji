"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { submitQuiz, type QuizResult } from "@/app/actions/academy-learn";
import type { QuizQuestion } from "@/lib/academy/content";
import type { LearnCopy } from "@/lib/academy/copy-learn";
import type { Answer } from "@/lib/academy/grading";
import { fill } from "@/lib/academy/locale";
import { ProgressBar } from "./progress";

const OPT = "flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-base transition-colors focus-visible:outline-2 focus-visible:outline-accent";
const PRIMARY = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-button px-8 text-base font-semibold text-white shadow-lg shadow-accent/20 hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const answered = (a: Answer) => a !== undefined && a !== null && !(Array.isArray(a) && a.length === 0);

/**
 * Module quiz, one question per screen with "n of N" and a progress bar. Answers go to the server, which grades them.
 * On a retry only the questions that were missed come back (the right ones are kept). Practice only: it does not count for the certificate.
 */
export function Quiz({ stepId, questions, locale, loggedIn, c, q, s, nextHref }: { stepId: string; questions: QuizQuestion[]; locale: string; loggedIn: boolean; c: LearnCopy["quiz"]; q: LearnCopy["read"]; s: LearnCopy["shell"]; nextHref: string }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [queue, setQueue] = useState<string[]>(() => questions.map((x) => x.id));
  const [i, setI] = useState(0);
  const [result, setResult] = useState<Extract<QuizResult, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const byId = useMemo(() => new Map(questions.map((x) => [x.id, x])), [questions]);
  const current = byId.get(queue[i]);
  const total = queue.length;
  const allDone = queue.every((id) => answered(answers[id]));

  const choose = (qq: QuizQuestion, idx: number) =>
    setAnswers((a) => {
      const cur = a[qq.id];
      if (qq.type === "single") return { ...a, [qq.id]: idx };
      const arr = Array.isArray(cur) ? cur : [];
      if (qq.type === "multiple") return { ...a, [qq.id]: arr.includes(idx) ? arr.filter((x) => x !== idx) : [...arr, idx] };
      return { ...a, [qq.id]: arr.includes(idx) ? arr : [...arr, idx] };
    });

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await submitQuiz(stepId, answers, locale);
      if (!r.ok) return setError(r.error === "login" ? c.need : s.error);
      setResult(r);
      router.refresh();
    });

  if (result) {
    const wrong = result.results.filter((x) => !x.right);
    return (
      <div className="space-y-6" role="status">
        <div className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-2xl font-semibold text-text">{fill(c.score, { n: result.score })}</p>
          <p className={`mt-1 ${result.passed ? "text-success" : "text-text-muted"}`}>{result.passed ? c.passed : c.failed}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {result.passed ? (
              <button type="button" onClick={() => router.push(nextHref)} className={PRIMARY}>{s.cont}<ArrowRight className="size-5" aria-hidden /></button>
            ) : (
              <button type="button" onClick={() => { const ids = wrong.map((x) => x.id); setAnswers((a) => { const n = { ...a }; for (const id of ids) delete n[id]; return n; }); setQueue(ids); setI(0); setResult(null); }} className={PRIMARY}>{fill(c.retryWrong, { n: wrong.length })}</button>
            )}
          </div>
        </div>
        <h3 className="text-lg font-semibold text-text">{c.review}</h3>
        <ol className="space-y-3">
          {questions.map((qq, n) => {
            const v = result.results.find((r) => r.id === qq.id);
            return (
              <li key={qq.id} className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-sm text-text"><span className="text-text-muted">{n + 1}.</span> {qq.prompt}</p>
                <p className={`mt-2 text-sm font-semibold ${v?.right ? "text-success" : "text-warning"}`}>{v?.right ? `✓ ${c.right}` : `✗ ${c.wrong}`}</p>
                {v?.explanation && <p className="mt-1 text-sm text-text-muted">{v.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (!current) return <p className="text-text-muted">{s.error}</p>;
  const cur = answers[current.id];
  const isLast = i === total - 1;

  return (
    <div className="space-y-5">
      <p className="text-sm text-text-muted">{c.intro}<span className={i === 0 ? "" : "hidden sm:inline"}> {q.practiceNote}</span></p>
      <div>
        <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium text-text">{fill(c.qn, { n: i + 1, total })}</span><span className="text-text-muted">{queue.filter((id) => answered(answers[id])).length}/{total}</span></div>
        <ProgressBar value={queue.filter((id) => answered(answers[id])).length} max={total} label={fill(c.qn, { n: i + 1, total })} />
      </div>
      <fieldset className="rounded-3xl bg-surface p-5 sm:p-8">
        <legend className="sr-only">{fill(c.qn, { n: i + 1, total })}</legend>
        <p className="text-lg font-medium text-text">{current.prompt}</p>
        <p className="mt-1 text-xs text-text-muted">{current.type === "single" ? c.single : current.type === "multiple" ? c.multiple : c.order}</p>
        <div className="mt-5 grid gap-3" role={current.type === "single" ? "radiogroup" : "group"}>
          {current.options.map((o, idx) => {
            const picked = Array.isArray(cur) ? cur.includes(idx) : cur === idx;
            const pos = Array.isArray(cur) && current.type === "order" ? cur.indexOf(idx) + 1 : 0;
            return (
              <button key={idx} type="button" role={current.type === "single" ? "radio" : current.type === "multiple" ? "checkbox" : "button"} aria-checked={current.type === "order" ? undefined : picked} onClick={() => choose(current, idx)} className={`${OPT} ${picked ? "border-accent bg-accent-soft" : "border-line bg-paper hover:border-accent/50"}`}>
                {current.type === "order" ? <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-sm">{pos || ""}</span> : <span aria-hidden className={`grid size-6 shrink-0 place-items-center border ${current.type === "single" ? "rounded-full" : "rounded-md"} ${picked ? "border-accent bg-accent-button text-white" : "border-line"}`}>{picked ? "✓" : ""}</span>}
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        {current.type === "order" && Array.isArray(cur) && cur.length > 0 && <button type="button" onClick={() => setAnswers((a) => ({ ...a, [current.id]: [] }))} className="mt-3 min-h-11 text-sm text-text-muted underline">{c.reset}</button>}
      </fieldset>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!loggedIn && <p className="text-sm text-text-muted">{c.need}</p>}
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-5 font-medium text-text hover:border-accent/50 disabled:opacity-40"><ArrowLeft className="size-4" aria-hidden />{c.prevQ}</button>
        {isLast ? (
          <button type="button" disabled={pending || !loggedIn || !allDone} onClick={submit} className={PRIMARY}>{c.seeResult}</button>
        ) : (
          <button type="button" disabled={!answered(cur)} onClick={() => setI((x) => x + 1)} className={PRIMARY}>{c.nextQ}<ArrowRight className="size-5" aria-hidden /></button>
        )}
      </div>
    </div>
  );
}
