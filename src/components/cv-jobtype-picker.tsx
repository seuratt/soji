"use client";

import { useState, useTransition } from "react";
import { saveJobTypes } from "@/app/actions/cv-flow";
import { track } from "@/lib/track";

export type JobTypeLabels = { title: string; hint: string; save: string; saving: string; saved: string; types: Record<"remote" | "hybrid" | "onsite", string>; note: string; error: string };

/** After paying for Market Match: which kinds of role to search. Remote is ticked; the counts say what exists in the person's countries today. */
export function CvJobTypePicker({ token, initial, counts, labels }: { token: string; initial: string[]; counts?: Record<"remote" | "hybrid" | "onsite", number> | null; labels: JobTypeLabels }) {
  const [types, setTypes] = useState<string[]>(initial.length ? initial : ["remote"]);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  const toggle = (k: string) => { setState("idle"); setTypes(types.includes(k) ? types.filter((x) => x !== k) : [...types, k]); };
  return (
    <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6" aria-labelledby="jobtype-title">
      <h2 id="jobtype-title" className="font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.hint}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {(["remote", "hybrid", "onsite"] as const).map((k) => (
          <li key={k}>
            <button type="button" aria-pressed={types.includes(k)} onClick={() => toggle(k)} className={`min-h-11 rounded-full border px-4 text-sm font-medium ${types.includes(k) ? "border-accent-strong bg-accent-soft text-accent-strong" : "border-line text-text hover:bg-white/[0.04]"}`}>
              {labels.types[k]}{counts ? ` · ${counts[k]}` : ""}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-text-muted">{labels.note}</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          disabled={pending || types.length === 0}
          onClick={() => start(async () => { const r = await saveJobTypes(token, types).catch(() => ({ ok: false })); setState(r.ok ? "saved" : "error"); if (r.ok) track("cv_jobtypes", { n: types.length }); })}
          className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {pending ? labels.saving : labels.save}
        </button>
        <p role="status" className="text-sm">{state === "saved" ? <span className="text-accent-strong">{labels.saved}</span> : state === "error" ? <span className="text-danger">{labels.error}</span> : null}</p>
      </div>
    </section>
  );
}
