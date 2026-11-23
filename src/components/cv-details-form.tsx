"use client";

import { useState, useTransition } from "react";
import { submitCvDetails } from "@/app/actions/cv-rebuild";
import { track } from "@/lib/track";

const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";

export type DetailsLabels = {
  title: string;
  intro: string;
  unknown: string;
  priv: string;
  answerHint: string;
  jobLabel: string;
  jobHint: string;
  submit: string;
  sending: string;
  sent: string;
  sentWait: string;
  errors: { limit: string; window: string; empty: string; generic: string };
};

type Choice = "answer" | "unknown" | "private";

/** After delivery: the questions whose answers would improve the CV, all optional, plus a job posting to tailor to. Nothing runs by itself: the owner re-runs the analysis. */
export function CvDetailsForm({ token, questions, labels, alreadySent }: { token: string; questions: { id: string; question: string; why: string }[]; labels: DetailsLabels; alreadySent: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(alreadySent);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [choice, setChoice] = useState<Record<string, Choice>>({});
  const [job, setJob] = useState("");

  if (done) {
    return (
      <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6" aria-labelledby="details-title">
        <h2 id="details-title" className="font-semibold text-text">{labels.title}</h2>
        <p role="status" className="mt-2 text-sm text-text-muted">{alreadySent ? labels.sentWait : labels.sent}</p>
      </section>
    );
  }

  const submit = () => {
    setError(null);
    start(async () => {
      const r = await submitCvDetails(token, {
        jobText: job,
        answers: questions.map((q) => {
          const c = choice[q.id] ?? "answer";
          return { id: q.id, answer: c === "answer" ? (text[q.id] ?? "") : "", ...(c !== "answer" ? { skipped: c } : {}) };
        }),
      });
      if (!r.ok) {
        setError(labels.errors[r.code ?? "generic"]);
        return;
      }
      track("cv_details_submit");
      setDone(true);
    });
  };

  return (
    <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6" aria-labelledby="details-title">
      <h2 id="details-title" className="font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.intro}</p>
      <div className="mt-4 space-y-5">
        {questions.map((q) => {
          const c = choice[q.id] ?? "answer";
          return (
            <fieldset key={q.id}>
              <legend className="text-sm font-medium text-text">{q.question}</legend>
              <p className="mt-0.5 text-xs text-text-muted">{q.why}</p>
              <textarea
                rows={3}
                maxLength={600}
                disabled={c !== "answer"}
                aria-label={q.question}
                placeholder={labels.answerHint}
                value={text[q.id] ?? ""}
                onChange={(e) => setText({ ...text, [q.id]: e.target.value })}
                className={`${FIELD} disabled:opacity-50`}
              />
              <div className="mt-1 flex flex-wrap gap-4 text-xs text-text-muted">
                {(["unknown", "private"] as const).map((k) => (
                  <label key={k} className="inline-flex min-h-8 items-center gap-2">
                    <input type="checkbox" checked={c === k} onChange={(e) => setChoice({ ...choice, [q.id]: e.target.checked ? k : "answer" })} className="size-4" />
                    {k === "unknown" ? labels.unknown : labels.priv}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
        <label className="block text-sm font-medium text-text">
          {labels.jobLabel}
          <textarea rows={4} maxLength={6000} value={job} onChange={(e) => setJob(e.target.value)} className={FIELD} />
          <span className="mt-1 block text-xs font-normal text-text-muted">{labels.jobHint}</span>
        </label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <button type="button" onClick={submit} disabled={pending} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
        {pending ? labels.sending : labels.submit}
      </button>
    </section>
  );
}
