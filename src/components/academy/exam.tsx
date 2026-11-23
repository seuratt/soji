"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { saveExamAnswer, startExam, submitExam, type ExamState, type StartResult, type SubmitResult } from "@/app/actions/academy-exam";
import type { LearnCopy } from "@/lib/academy/copy-learn";
import type { Answer } from "@/lib/academy/grading";
import { EXAM } from "@/lib/academy/access";
import { fill } from "@/lib/academy/locale";
import { Link } from "@/i18n/navigation";

const OPT = "flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-base transition-colors focus-visible:outline-2 focus-visible:outline-accent";
const BTN = "inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90 disabled:opacity-50";

const mmss = (ms: number, seconds: boolean) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60);
  return seconds ? `${m}:${String(t % 60).padStart(2, "0")}` : `${m} min`;
};

/** One question per screen. The server holds the right answers and decides when time is up; this only shows and sends. */
export function ExamClient({ c, name, resume }: { c: LearnCopy["exam"]; name: string; resume: boolean }) {
  const [state, setState] = useState<ExamState | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [i, setI] = useState(0);
  const [nm, setNm] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [showSec, setShowSec] = useState(true);
  const [live, setLive] = useState("");
  const [pending, start] = useTransition();
  const [offset, setOffset] = useState(0);
  const warned = useRef<{ w5: boolean; w1: boolean }>({ w5: false, w1: false });
  const submitting = useRef(false);

  const begin = () => start(async () => {
    setError(null);
    const r: StartResult = await startExam(nm);
    if (!r.ok) return setError(c.errors[r.error]);
    setOffset(new Date(r.state.serverNow).getTime() - Date.now());
    setAnswers(r.state.answers);
    setState(r.state);
  });

  const finish = useCallback(() => {
    if (!state || submitting.current) return;
    submitting.current = true;
    start(async () => {
      const r = await submitExam(state.attemptId);
      if (r.ok) setResult(r); else setError(c.errors.login);
      submitting.current = false;
    });
  }, [state, c.errors.login]);

  // The tick does everything: the clock, the 5 and 1 minute warnings, and the automatic submit when time is up (the server enforces it too).
  useEffect(() => {
    if (!state || result) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const l = new Date(state.endsAt).getTime() - (t + offset);
      if (l <= 300_000 && l > 60_000 && !warned.current.w5) { warned.current.w5 = true; setLive(c.warn5); }
      if (l <= 60_000 && l > 0 && !warned.current.w1) { warned.current.w1 = true; setLive(c.warn1); }
      if (l <= 0) { setLive(c.timeUp); finish(); }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [state, result, offset, finish, c.warn5, c.warn1, c.timeUp]);

  const left = state ? new Date(state.endsAt).getTime() - (now + offset) : 0;

  if (result) {
    return (
      <div className="rounded-3xl bg-surface p-6 sm:p-8" role="status">
        <h2 className="font-display text-2xl font-semibold text-text">{c.result}</h2>
        <p className="mt-3 text-xl text-text">{fill(c.score, { n: result.score })} · <span className={result.passed ? "text-success" : "text-warning"}>{result.passed ? c.pass : c.fail}</span></p>
        {result.passed ? <p className="mt-2 text-text-muted">{c.certReady}</p> : (
          <>
            <p className="mt-2 text-text-muted">{fill(c.attemptsLeft, { n: result.attemptsLeft })}</p>
            {result.weak.length > 0 && (<><h3 className="mt-4 font-semibold text-text">{c.weak}</h3><ul className="mt-1 list-disc pl-5 text-text-muted">{result.weak.map((w) => <li key={w}>{w}</li>)}</ul></>)}
          </>
        )}
        <Link href="/academy/me" className={`${BTN} mt-6`}>{result.passed ? c.viewCert : c.back}</Link>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="space-y-5">
        <p className="text-text-muted">{fill(c.intro, { q: EXAM.questions, m: EXAM.minutes, p: EXAM.passPercent, a: EXAM.maxAttempts })}</p>
        {!resume && (
          <div>
            <label htmlFor="exam-name" className="block text-sm font-medium text-text">{c.nameLabel}</label>
            <input id="exam-name" value={nm} onChange={(e) => setNm(e.target.value)} maxLength={120} autoComplete="name" className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-3 text-base text-text focus-visible:outline-2 focus-visible:outline-accent" />
            <p className="mt-1 text-xs text-text-muted">{c.nameNote}</p>
          </div>
        )}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="button" onClick={begin} disabled={pending} className={BTN}>{resume ? c.resume : c.start}</button>
      </div>
    );
  }

  const q = state.questions[i];
  const cur = answers[q.id];
  const answeredCount = state.questions.filter((x) => answers[x.id] !== undefined && answers[x.id] !== null && !(Array.isArray(answers[x.id]) && (answers[x.id] as number[]).length === 0)).length;

  const choose = (idx: number) => {
    let next: Answer;
    if (q.type === "single") next = idx;
    else {
      const arr = Array.isArray(cur) ? cur : [];
      next = q.type === "multiple" ? (arr.includes(idx) ? arr.filter((x) => x !== idx) : [...arr, idx]) : arr.includes(idx) ? arr : [...arr, idx];
    }
    setAnswers((a) => ({ ...a, [q.id]: next }));
    void saveExamAnswer(state.attemptId, q.id, next);
  };
  const clearOrder = () => { setAnswers((a) => ({ ...a, [q.id]: [] })); void saveExamAnswer(state.attemptId, q.id, []); };
  const urgent = left <= 60_000;

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <p className="text-sm text-text-muted">{fill(c.question, { n: i + 1, total: state.questions.length })}</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setShowSec((s) => !s)} className="min-h-11 text-xs text-text-muted underline">{showSec ? c.hideSeconds : c.showSeconds}</button>
          <p className={`font-mono text-lg font-semibold tabular-nums ${urgent ? "text-danger" : "text-text"}`} aria-label={c.timeLeft}>{urgent ? "⚠ " : ""}{mmss(left, showSec)}</p>
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{live}</p>
      {live && <p className="mt-3 rounded-xl bg-warning/10 p-3 text-sm text-text" aria-hidden>{live}</p>}

      <div className="mt-6 rounded-3xl bg-surface p-5 sm:p-8">
        <p className="text-lg font-medium text-text">{q.prompt}</p>
        <div className="mt-5 grid gap-3" role={q.type === "single" ? "radiogroup" : "group"}>
          {q.options.map((o, idx) => {
            const picked = Array.isArray(cur) ? cur.includes(idx) : cur === idx;
            const pos = Array.isArray(cur) && q.type === "order" ? cur.indexOf(idx) + 1 : 0;
            return (
              <button key={idx} type="button" role={q.type === "single" ? "radio" : q.type === "multiple" ? "checkbox" : "button"} aria-checked={q.type === "order" ? undefined : picked} onClick={() => choose(idx)} className={`${OPT} ${picked ? "border-accent bg-accent-soft" : "border-line bg-paper hover:border-accent/50"}`}>
                {q.type === "order" ? <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-sm">{pos || ""}</span> : <span aria-hidden className={`grid size-6 shrink-0 place-items-center border ${q.type === "single" ? "rounded-full" : "rounded-md"} ${picked ? "border-accent bg-accent-button text-white" : "border-line"}`}>{picked ? "✓" : ""}</span>}
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        {q.type === "order" && Array.isArray(cur) && cur.length > 0 && <button type="button" onClick={clearOrder} className="mt-3 min-h-11 text-sm text-text-muted underline">↺</button>}
        <button type="button" onClick={() => setFlags((f) => { const n = new Set(f); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })} aria-pressed={flags.has(q.id)} className="mt-5 min-h-11 text-sm text-text-muted underline">{flags.has(q.id) ? `⚑ ${c.flagged}` : `⚐ ${c.flag}`}</button>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} className="inline-flex min-h-12 items-center rounded-full border border-line px-6 font-semibold text-text disabled:opacity-40">{c.prev}</button>
        {i < state.questions.length - 1 ? (
          <button type="button" onClick={() => setI((x) => x + 1)} className={BTN}>{c.next}</button>
        ) : (
          <button type="button" disabled={pending} onClick={() => { const left = state.questions.length - answeredCount; if (left === 0 || window.confirm(fill(c.confirmFinish, { left }))) finish(); }} className={BTN}>{c.finish}</button>
        )}
      </div>

      <nav aria-label={c.grid} className="mt-8">
        <ol className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {state.questions.map((x, n) => {
            const a = answers[x.id];
            const answered = a !== undefined && a !== null && !(Array.isArray(a) && a.length === 0);
            return (
              <li key={x.id}>
                <button type="button" onClick={() => setI(n)} aria-current={n === i ? "true" : undefined} aria-label={`${n + 1}${flags.has(x.id) ? " ⚑" : ""}`} className={`relative grid min-h-11 w-full place-items-center rounded-xl border text-sm font-medium ${n === i ? "border-accent bg-accent-soft text-text" : answered ? "border-line bg-surface text-text" : "border-dashed border-line text-text-muted"}`}>
                  {n + 1}{flags.has(x.id) && <span aria-hidden className="absolute right-1 top-0 text-xs text-warning">⚑</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
    </div>
  );
}
