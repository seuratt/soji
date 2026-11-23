"use client";

import { useState, useTransition } from "react";
import { saveWizardPicks } from "@/app/actions/cv-rebuild";
import type { CvStructure } from "@/lib/cv/structure";
import type { CvDoc } from "@/lib/cv/render";
import type { WizardPicks } from "@/lib/cv/wizard-doc";
import { track } from "@/lib/track";

export type CompareLabels = { compareTitle: string; compareIntro: string; mine: string; reviewed: string; useMine: string; useReviewed: string; headline: string; summary: string; skills: string; roles: string; noMatch: string; same: string; save: string; saving: string; saved: string; downloadMine: string; downloadMerged: string; error: string };

const btn = (on: boolean) => `min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-accent-strong bg-accent-soft text-accent-strong" : "border-line text-text hover:bg-white/[0.04]"}`;

/** One block per part of the CV: the customer's text next to the reviewed text, and one choice. Parts that are identical or have no counterpart are not offered. */
export function CvWizardCompare({ token, mine, reviewed, matches, initial, labels, pdfBase }: { token: string; mine: CvStructure; reviewed: CvDoc; matches: number[]; initial: WizardPicks; labels: CompareLabels; pdfBase: string }) {
  const [picks, setPicks] = useState<WizardPicks>({ ...initial, roles: initial.roles ?? {} });
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  const set = (patch: Partial<WizardPicks>) => { setState("idle"); setPicks({ ...picks, ...patch }); };
  const same = (a: string, b: string) => a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

  const text = (title: string, a: string, b: string, key: "headline" | "summary") =>
    !b || same(a, b) ? null : (
      <div className="rounded-2xl border border-line p-4">
        <h3 className="font-semibold text-text">{title}</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.mine}</p><p lang="en" className="mt-1 text-[15px] text-text">{a || "–"}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-accent-strong">{labels.reviewed}</p><p lang="en" className="mt-1 text-[15px] text-text">{b}</p></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-pressed={!picks[key]} onClick={() => set({ [key]: false })} className={btn(!picks[key])}>{labels.useMine}</button>
          <button type="button" aria-pressed={!!picks[key]} onClick={() => set({ [key]: true })} className={btn(!!picks[key])}>{labels.useReviewed}</button>
        </div>
      </div>
    );

  const save = () =>
    start(async () => {
      const r = await saveWizardPicks(token, picks).catch(() => ({ ok: false }));
      setState(r.ok ? "saved" : "error");
      if (r.ok) track("cv_wizard_picks");
    });

  return (
    <section aria-labelledby="compare-title" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6">
      <h2 id="compare-title" className="font-display text-2xl font-semibold text-text">{labels.compareTitle}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.compareIntro}</p>
      <div className="mt-5 space-y-4">
        {text(labels.headline, mine.headline, reviewed.headline, "headline")}
        {text(labels.summary, mine.summary, reviewed.summary, "summary")}
        {reviewed.skills.length > 0 && !same(mine.skills.join(", "), reviewed.skills.join(", ")) && (
          <div className="rounded-2xl border border-line p-4">
            <h3 className="font-semibold text-text">{labels.skills}</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.mine}</p><p lang="en" className="mt-1 text-[15px] text-text">{mine.skills.join(", ") || "–"}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-accent-strong">{labels.reviewed}</p><p lang="en" className="mt-1 text-[15px] text-text">{reviewed.skills.join(", ")}</p></div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-pressed={!picks.skills} onClick={() => set({ skills: false })} className={btn(!picks.skills)}>{labels.useMine}</button>
              <button type="button" aria-pressed={!!picks.skills} onClick={() => set({ skills: true })} className={btn(!!picks.skills)}>{labels.useReviewed}</button>
            </div>
          </div>
        )}
        <h3 className="pt-2 text-[13px] font-semibold uppercase tracking-wide text-text-muted">{labels.roles}</h3>
        {mine.experience.map((r, i) => {
          const j = matches[i];
          const rev = j >= 0 ? reviewed.experience[j] : null;
          const identical = !!rev && same(r.bullets.join(" "), rev.bullets.join(" "));
          const on = !!picks.roles?.[String(i)];
          return (
            <div key={i} className="rounded-2xl border border-line p-4">
              <h4 lang="en" className="font-semibold text-text">{[r.title, r.company].filter(Boolean).join(" · ")}</h4>
              {!rev ? <p className="mt-2 text-sm text-text-muted">{labels.noMatch}</p> : identical ? <p className="mt-2 text-sm text-text-muted">{labels.same}</p> : (
                <>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{labels.mine}</p><ul className="mt-1 list-disc space-y-1 pl-4 text-[15px] text-text">{r.bullets.map((b, k) => <li lang="en" key={k}>{b}</li>)}</ul></div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-accent-strong">{labels.reviewed}</p><ul className="mt-1 list-disc space-y-1 pl-4 text-[15px] text-text">{rev.bullets.map((b, k) => <li lang="en" key={k}>{b}</li>)}</ul></div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" aria-pressed={!on} onClick={() => set({ roles: { ...picks.roles, [String(i)]: false } })} className={btn(!on)}>{labels.useMine}</button>
                    <button type="button" aria-pressed={on} onClick={() => set({ roles: { ...picks.roles, [String(i)]: true } })} className={btn(on)}>{labels.useReviewed}</button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">{pending ? labels.saving : labels.save}</button>
        <a href={`${pdfBase}?v=mine`} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-text hover:bg-white/[0.04]">{labels.downloadMine}</a>
        <a href={`${pdfBase}?v=merged`} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-text hover:bg-white/[0.04]">{labels.downloadMerged}</a>
        <p role="status" className="text-sm text-text">{state === "saved" ? <span className="text-accent-strong">{labels.saved}</span> : state === "error" ? <span className="text-danger">{labels.error}</span> : null}</p>
      </div>
    </section>
  );
}
