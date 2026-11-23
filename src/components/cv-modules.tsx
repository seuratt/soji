import type { CvAnalysisResultT } from "@/lib/cv/schema";

const card = "rounded-2xl border border-surface-border bg-surface p-5 sm:p-6";

export type ModuleLabels = {
  interviewTitle: string;
  interviewIntro: string;
  why: string;
  outline: string;
  scopeTitle: string;
  scopeIntro: string;
  contribution: Record<"execution" | "collaboration" | "leadership" | "people_management" | "strategy", string>;
  skillProofTitle: string;
  skillProofIntro: string;
  skillStatus: Record<"demonstrated" | "declared" | "insufficient", string>;
  jobTitle: string;
  jobIntro: string;
  required: string;
  preferred: string;
  reqStatus: Record<"demonstrated" | "partial" | "not_shown", string>;
  evidence: string;
  action: string;
  notShownNote: string;
};

const TONE = { demonstrated: "bg-success/15 text-success", partial: "bg-[color:var(--color-signal)]/15 text-[color:var(--color-signal)]", declared: "bg-[color:var(--color-signal)]/15 text-[color:var(--color-signal)]", not_shown: "bg-white/[0.06] text-text-muted", insufficient: "bg-white/[0.06] text-text-muted" } as const;

/** The report modules beyond the rewritten CV. Each quote shown here was checked against the original CV on the server. */
export function ReportModules({ a, labels }: { a: CvAnalysisResultT; labels: ModuleLabels }) {
  const risks = a.interviewRisks ?? [];
  const scope = a.seniority?.scope ?? [];
  const skills = a.skillProof ?? [];
  const job = a.jobFit;
  return (
    <>
      {job && job.requirements.length > 0 && (
        <div className={card}>
          <h3 className="font-semibold text-text">{labels.jobTitle}</h3>
          <p className="mt-1 text-sm text-text-muted">{job.jobTitle ? `${job.jobTitle}. ` : ""}{labels.jobIntro}</p>
          {job.summary && <p className="mt-2 text-sm text-text">{job.summary}</p>}
          <ul className="mt-3 space-y-3">
            {job.requirements.map((r, k) => (
              <li key={k} className="rounded-xl bg-white/[0.04] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[r.status]}`}>{labels.reqStatus[r.status]}</span>
                  <span className="text-xs text-text-muted">{r.kind === "required" ? labels.required : labels.preferred}</span>
                </div>
                <p lang="en" className="mt-1 text-text">{r.requirement}</p>
                {r.evidence ? <p lang="en" className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.evidence}:</span> “{r.evidence}”</p> : <p className="mt-1 text-text-muted">{labels.notShownNote}</p>}
                {r.action && <p className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.action}:</span> {r.action}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {risks.length > 0 && (
        <div className={card}>
          <h3 className="font-semibold text-text">{labels.interviewTitle}</h3>
          <p className="mt-1 text-sm text-text-muted">{labels.interviewIntro}</p>
          <ol className="mt-3 space-y-3">
            {risks.map((r, k) => (
              <li key={k} className="rounded-xl bg-white/[0.04] p-3 text-sm">
                <p className="font-medium text-text">{r.question}</p>
                <p lang="en" className="mt-1 text-text-muted">“{r.quote}”</p>
                <p className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.why}:</span> {r.whyAsked}</p>
                {r.answerOutline && <p className="mt-1 text-text-muted"><span className="font-medium text-text">{labels.outline}:</span> {r.answerOutline}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {(scope.length > 0 || a.seniority?.positioning) && (
        <div className={card}>
          <h3 className="font-semibold text-text">{labels.scopeTitle}</h3>
          <p className="mt-1 text-sm text-text-muted">{labels.scopeIntro}</p>
          {a.seniority?.positioning && <p className="mt-2 text-sm text-text">{a.seniority.positioning}</p>}
          {scope.length > 0 && (
            <ul className="mt-3 space-y-3">
              {scope.map((s, k) => (
                <li key={k} className="rounded-xl bg-white/[0.04] p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-strong">{labels.contribution[s.contribution]}</span>
                    <span lang="en" className="text-text">{s.role}</span>
                  </div>
                  <p lang="en" className="mt-1 text-text-muted">“{s.quote}”</p>
                  {s.note && <p className="mt-1 text-text-muted">{s.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {skills.length > 0 && (
        <div className={card}>
          <h3 className="font-semibold text-text">{labels.skillProofTitle}</h3>
          <p className="mt-1 text-sm text-text-muted">{labels.skillProofIntro}</p>
          <ul className="mt-3 space-y-2">
            {skills.map((s, k) => (
              <li key={k} className="rounded-xl bg-white/[0.04] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[s.status]}`}>{labels.skillStatus[s.status]}</span>
                  <span lang="en" className="font-medium text-text">{s.skill}</span>
                </div>
                {s.quote && <p lang="en" className="mt-1 text-text-muted">“{s.quote}”</p>}
                {s.suggestion && <p className="mt-1 text-text-muted">{s.suggestion}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
