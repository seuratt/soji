import { AlertTriangle, Check, ChevronDown, Info, Lock, Minus } from "lucide-react";
import type { CheckState, Report } from "@/lib/cv/report";
import { fill, ruleText } from "@/lib/cv/i18n";

type CheckText = { t: string; ok?: string; ne?: string; na?: string; d?: string };
export type ReportLabels = {
  title: string;
  intro: string;
  nav: string;
  severity: Record<"critical" | "warning" | "info", string>;
  pointsMany: string;
  pointsOne: string;
  affected: string;
  excerpts: string;
  why: string;
  fix: string;
  example: string;
  words: string;
  states: Record<CheckState, string>;
  groupScore: string;
  problemsOne: string;
  problemsMany: string;
  noProblems: string;
  fitNone: string;
  fitNote: string;
  groups: Record<string, string>;
  checks: Record<string, CheckText>;
  included: { title: string; intro: string; items: Record<string, CheckText> };
};

const ICON: Record<CheckState, React.ReactNode> = {
  ok: <Check className="size-4 text-accent-strong" aria-hidden />,
  issue: <AlertTriangle className="size-4 text-[color:var(--color-signal)]" aria-hidden />,
  advisory: <Info className="size-4 text-text-muted" aria-hidden />,
  notEvaluated: <Minus className="size-4 text-text-muted" aria-hidden />,
  notApplicable: <Minus className="size-4 text-text-muted" aria-hidden />,
};
const TAG: Record<CheckState, string> = {
  ok: "bg-white/[0.06] text-text-muted",
  issue: "bg-[color:var(--color-signal)]/15 text-[color:var(--color-signal)]",
  advisory: "bg-white/[0.06] text-text-muted",
  notEvaluated: "bg-white/[0.06] text-text-muted",
  notApplicable: "bg-white/[0.06] text-text-muted",
};
const SEV: Record<"critical" | "warning" | "info", string> = {
  critical: "bg-red-500/15 text-red-300",
  warning: "bg-[color:var(--color-signal)]/15 text-[color:var(--color-signal)]",
  info: "bg-white/[0.06] text-text-muted",
};

/**
 * Every check of the free analysis, grouped by the score category it belongs to. The points on each finding come from the same ledger that
 * makes the total, so what is listed adds up to what was taken off. A check that did not run is never shown as passed.
 */
export function ReportGroups({ report, labels, locale }: { report: Report; labels: ReportLabels; locale: string }) {
  const problems = (n: number) => (n === 0 ? labels.noProblems : n === 1 ? labels.problemsOne : fill(labels.problemsMany, { n }));
  const pts = (n: number) => (n === 1 ? labels.pointsOne : fill(labels.pointsMany, { n }));
  return (
    <section id="cv-report" aria-labelledby="report-title" className="mt-14 scroll-mt-24">
      <h2 id="report-title" className="font-display text-3xl font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 max-w-3xl text-[15px] text-text-muted">{labels.intro}</p>

      <div className="mt-6 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label={labels.nav} className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:mx-0 lg:mb-0 lg:block lg:self-start lg:space-y-1 lg:overflow-visible lg:px-0">
          {report.groups.map((g) => (
            <a key={g.id} href={`#cat-${g.id}`} className="flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-full border border-line px-4 text-sm text-text hover:bg-white/[0.04] lg:rounded-xl lg:border-0">
              <span>{labels.groups[g.id]}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${g.problems ? TAG.issue : TAG.ok}`}>{g.score ? fill(labels.groupScore, g.score) : "–"}</span>
            </a>
          ))}
          <a href="#cat-included" className="flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-full border border-line px-4 text-sm text-text hover:bg-white/[0.04] lg:rounded-xl lg:border-0">
            <span>{labels.included.title.split(":")[0]}</span>
            <Lock className="size-3.5 text-accent-strong" aria-hidden />
          </a>
        </nav>

        <div className="space-y-8">
          {report.groups.map((g) => (
            <section key={g.id} id={`cat-${g.id}`} aria-labelledby={`cat-${g.id}-t`} className="scroll-mt-24">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 id={`cat-${g.id}-t`} className="font-display text-xl font-semibold text-text">
                  {labels.groups[g.id]}
                  {g.score && <span className="ml-2 text-base font-normal text-text-muted">{fill(labels.groupScore, g.score)}</span>}
                </h3>
                <span className="text-sm text-text-muted">{g.score ? `${problems(g.problems)}${g.deducted ? ` · ${pts(g.deducted)}` : ""}` : labels.states.notEvaluated}</span>
              </div>
              {g.id === "fit" && <p className="mt-1 text-sm text-text-muted">{labels.fitNote}</p>}
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-surface">
                {g.checks.map((c) => {
                  const t = labels.checks[c.id];
                  if (!t) return null;
                  const body = c.state === "ok" ? t.ok : c.state === "notEvaluated" ? t.ne : c.state === "notApplicable" ? t.na : null;
                  return (
                    <li key={c.id}>
                      <details open={c.state === "issue"} className="group">
                        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5">
                          <span className="shrink-0">{ICON[c.state]}</span>
                          <span className="flex-1 text-base font-medium text-text">{t.t}</span>
                          {c.state === "issue" && c.severity ? (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${SEV[c.severity]}`}>{labels.severity[c.severity]} · {pts(c.findings.reduce((n, v) => n + v.points, 0))}</span>
                          ) : (
                            <span className={`hidden rounded-full px-2.5 py-0.5 text-xs font-semibold sm:inline ${TAG[c.state]}`}>{labels.states[c.state]}</span>
                          )}
                          <ChevronDown className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pl-12">
                          <p className="text-xs font-semibold"><span className={`rounded-full px-2.5 py-0.5 ${TAG[c.state]}`}>{labels.states[c.state]}</span></p>
                          {body && <p className="text-[15px] text-text-muted">{g.id === "fit" && c.state === "notEvaluated" ? labels.fitNone : body}</p>}
                          {c.findings.map(({ finding: f, points, affected, excerpts }) => {
                            const params = (f.params ?? {}) as Record<string, string | number>;
                            const variant = f.id === "R-A04" ? (Number(params.pages) >= 3 ? "long" : Number(params.words) < 250 ? "short" : undefined) : undefined;
                            const r = (variant && ruleText(locale, f.id, variant)) || ruleText(locale, f.id, String(params.missing ?? ""));
                            if (!r) return null;
                            return (
                              <div key={f.id} className="rounded-xl bg-white/[0.04] p-3 text-[15px]">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${SEV[f.severity]}`}>{labels.severity[f.severity]}</span>
                                  <span className="text-xs text-text-muted">{f.advisory || points === 0 ? labels.states.advisory : pts(points)}</span>
                                  {affected && <span className="text-xs text-text-muted">· {fill(labels.affected, affected)}</span>}
                                </div>
                                <p className="mt-1 font-medium text-text">{fill(r.title, params)}</p>
                                <p className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.why}:</span> {r.why}</p>
                                <p className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.fix}:</span> {r.fix}</p>
                                {typeof params.words === "string" && <p lang="en" className="mt-1 text-text">{fill(labels.words, { words: params.words })}</p>}
                                {excerpts.length > 0 && (
                                  <div className="mt-2">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.excerpts}</p>
                                    <ul className="mt-1 space-y-1">
                                      {excerpts.map((x) => <li key={x} lang="en" className="rounded-lg bg-white/[0.04] p-2 text-sm text-text-muted">{x}</li>)}
                                    </ul>
                                  </div>
                                )}
                                {r.example && excerpts.length === 0 && <p lang="en" className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.example}:</span> {r.example}</p>}
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <section id="cat-included" aria-labelledby="cat-included-t" className="scroll-mt-24 rounded-2xl border border-surface-border p-5 sm:p-6">
            <h3 id="cat-included-t" className="flex items-center gap-2 font-display text-xl font-semibold text-text"><Lock className="size-4 text-accent-strong" aria-hidden />{labels.included.title}</h3>
            <p className="mt-1 text-[15px] text-text-muted">{labels.included.intro}</p>
            <ul className="mt-3 space-y-3">
              {report.included.map((c) => {
                const t = labels.included.items[c.id];
                return t ? (
                  <li key={c.id} className="text-[15px]">
                    <p className="font-medium text-text">{t.t}</p>
                    <p className="text-text-muted">{fill(t.ok ?? "", (c.metric ?? {}) as Record<string, string | number>)}</p>
                  </li>
                ) : null;
              })}
            </ul>
          </section>
        </div>
      </div>
    </section>
  );
}
