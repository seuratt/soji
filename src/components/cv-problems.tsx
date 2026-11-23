"use client";

import { useEffect, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { markCvOffer } from "@/app/actions/cv-review";
import { track } from "@/lib/track";

export type ProblemLevel = "critical" | "important" | "suggestion";
export type ProblemItem = {
  id: string;
  level: ProblemLevel;
  /** Points this problem costs, from the same weights the score uses. */
  pts: number;
  title: string;
  why: string;
  fix: string;
  chip?: string;
  example?: string;
  /** The person's own bullet and its rule-based rewrite, when this problem is about that bullet. */
  before?: string;
  beforeLang?: string;
  beforeNotes?: string;
  after?: string;
};
export type ProblemLabels = {
  title: string;
  sub: string;
  pts: string;
  ptsOne: string;
  levels: Record<ProblemLevel, string>;
  done: string;
  undo: string;
  doneTag: string;
  preview: string;
  copy: string;
  copied: string;
  instruction: string;
  exitTitle: string;
  exitBody: string;
  missing: string;
  fixLabel: string;
  before: string;
  after: string;
  exampleLabel: string;
  locked: string;
};

const LEVEL_STYLE: Record<ProblemLevel, string> = {
  critical: "bg-red-500/15 text-red-300",
  important: "bg-[color:var(--color-signal)]/15 text-[color:var(--color-signal)]",
  suggestion: "bg-white/[0.06] text-text-muted",
};
const DOT: Record<ProblemLevel, string> = { critical: "bg-red-400", important: "bg-[color:var(--color-signal)]", suggestion: "bg-text-muted" };
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

function Highlighted({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[ADD:[^\]]*\])/g).map((part, k) =>
        part.startsWith("[ADD:") ? (
          <mark key={k} className="rounded bg-[color:var(--color-signal)]/25 px-1 text-text">
            {part}
          </mark>
        ) : (
          <span key={k}>{part}</span>
        ),
      )}
    </>
  );
}

/**
 * "N points to reach 100" (designer note on the problems block): the distance to the goal first, the problems ordered by the
 * points they cost, one action per card, and a local preview when the person marks a fix as done. The preview never changes
 * the official score; that only changes with a new check.
 */
export function ProblemsBlock({
  token,
  score,
  gain,
  recovered,
  items,
  labels,
  exit,
}: {
  token: string;
  score: number;
  gain: number;
  recovered?: Record<string, number>;
  items: ProblemItem[];
  labels: ProblemLabels;
  exit: { href?: string; cta: string; notify?: string; notifyDone?: string };
}) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [notified, setNotified] = useState(false);
  const [, start] = useTransition();
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPulse(true), 300);
    return () => clearTimeout(t);
  }, []);

  const gained = recovered?.[[...done].sort().join("|")] ?? items.filter((x) => done.has(x.id)).reduce((s, x) => s + x.pts, 0);
  const preview = Math.min(100, score + gained);
  const missing = 100 - score;
  const toggle = (id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else {
      next.add(id);
      track("cv_problem_marked_fixed", { rule: id });
    }
    setDone(next);
  };

  return (
    <section id="cv-problems" aria-labelledby="problems-title" className="mt-12 scroll-mt-24">
      <h2 id="problems-title" className="font-display text-3xl font-semibold text-text">
        {fill(labels.title, { n: missing })}
      </h2>
      {gain > 0 && <p className="mt-1 text-base text-text">{fill(labels.sub, { n: items.length, x: gain })}</p>}

      {/* score → 100: what is missing is set apart and pulses once on arrival; marked fixes fill it as a preview */}
      <div className="mt-4" aria-hidden>
        <div className="flex h-3 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent" style={{ width: `${score}%` }} />
          <div className="h-full bg-accent-strong transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${preview - score}%` }} />
          <div className={`h-full flex-1 bg-[repeating-linear-gradient(45deg,rgb(255_255_255/0.25)_0_4px,transparent_4px_8px)] ${pulse ? "cv-pulse-once" : ""}`} />
        </div>
        <div className="mt-1 flex justify-between text-[13px] text-text-muted">
          <span>{score}</span>
          <span>
            {missing > 0 && `${missing} ${labels.missing} · `}100
          </span>
        </div>
      </div>
      {gained > 0 && (
        <p role="status" className="mt-2 text-[15px] font-medium text-text">
          {fill(labels.preview, { s: preview })}
        </p>
      )}

      <ol className="mt-6 space-y-4">
        {items.map((it, i) => {
          const isDone = done.has(it.id);
          return (
            <li key={it.id} id={i === 0 ? "cv-problem-1" : `cv-fix-${it.id}`} data-rule={it.id} className={`scroll-mt-24 rounded-3xl bg-surface p-5 transition-opacity sm:p-6 ${isDone ? "opacity-60" : ""}`}>
              <div className="flex items-start gap-3">
                <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${isDone ? "bg-accent-button text-white" : "bg-white/[0.08] text-text"}`}>
                  {isDone ? <Check className="size-4" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${LEVEL_STYLE[it.level]}`}>
                      <span className={`size-1.5 rounded-full ${DOT[it.level]}`} aria-hidden />
                      {labels.levels[it.level]}
                    </span>
                    {it.pts > 0 && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-semibold text-accent-strong">{it.pts === 1 ? labels.ptsOne : fill(labels.pts, { n: it.pts })}</span>}
                    {it.chip && <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[13px] text-text-muted">{it.chip}</span>}
                    {isDone && <span className="text-[13px] font-semibold text-accent-strong">{labels.doneTag}</span>}
                  </div>
                  <h3 className="mt-2 text-xl font-semibold leading-snug text-text">{it.title}</h3>
                  <p className="mt-1 text-base text-text">{it.why}</p>
                  <p className="mt-2 text-base text-text">
                    <span className="font-semibold">{labels.fixLabel}:</span> {it.fix}
                  </p>

                  {it.before && (
                    <div id="cv-teaser" className="mt-4 grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">{labels.before}</p>
                        <p lang={it.beforeLang || undefined} className="mt-1 rounded-xl bg-white/[0.04] p-3 text-base text-text">
                          {it.before}
                        </p>
                        {it.beforeNotes && <p className="mt-1.5 text-[13px] text-text-muted">{it.beforeNotes}</p>}
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-wide text-accent-strong">{labels.after}</p>
                        {it.after ? (
                          <p lang="en" className="mt-1 rounded-xl border border-accent/40 bg-accent-soft p-3 text-base text-text">
                            <Highlighted text={it.after} />
                          </p>
                        ) : (
                          <p className="mt-1 rounded-xl border border-dashed border-line p-3 text-base text-text-muted">{labels.locked}</p>
                        )}
                      </div>
                    </div>
                  )}
                  {it.after && <p className="mt-2 text-[13px] text-text-muted">{labels.instruction}</p>}
                  {!it.before && it.example && (
                    <div className="mt-3">
                      <p className="text-[13px] font-medium text-text-muted">{labels.exampleLabel}</p>
                      <p lang="en" className="mt-1.5 rounded-xl bg-white/[0.04] p-3 text-base text-text">
                        {it.example}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {it.after && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(it.after!);
                            setCopied(it.id);
                            track("cv_copy_rewrite", { rule: it.id });
                            setTimeout(() => setCopied(null), 1800);
                          } catch {
                            /* clipboard blocked: the text stays selectable */
                          }
                        }}
                        className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-[15px] font-medium text-text hover:bg-white/[0.06]"
                      >
                        {copied === it.id ? labels.copied : labels.copy}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-pressed={isDone}
                      onClick={() => toggle(it.id)}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium ${isDone ? "text-text-muted underline" : "bg-white/[0.08] text-text hover:bg-white/[0.12]"}`}
                    >
                      {isDone ? labels.undo : (
                        <>
                          <Check className="size-4" aria-hidden /> {labels.done}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {/* The way out of the block: do it by hand, or have it done (no price on a button that does not lead to payment). */}
      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base text-text">
          <span className="font-semibold">{labels.exitTitle}</span> {labels.exitBody}
        </p>
        {exit.href ? (
          <a href={exit.href} onClick={() => track("cv_offer_click", { placement: "problems_exit", tier: "paid", paid_enabled: true, level: 1 })} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent-button px-6 text-base font-semibold text-white hover:opacity-90">
            {exit.cta}
          </a>
        ) : notified ? (
          <p role="status" className="text-[15px] font-medium text-text">{exit.notifyDone}</p>
        ) : (
          <button
            type="button"
            onClick={() => {
              track("cv_offer_click", { placement: "problems_exit", tier: "planned", paid_enabled: false });
              setNotified(true);
              start(() => void markCvOffer(token, "click", 1, "problems_exit"));
            }}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-accent-strong px-6 text-base font-semibold text-accent-strong hover:bg-accent-soft"
          >
            {exit.notify}
          </button>
        )}
      </div>
    </section>
  );
}
