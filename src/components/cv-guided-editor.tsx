"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { previewBulletChoices, saveBulletChoices } from "@/app/actions/cv-rebuild";
import { track } from "@/lib/track";

export type GuidedItem = { key: string; current: string; proposed: string; original: string | null };
export type GuidedRole = { title: string; company: string; items: GuidedItem[] };
export type GuidedLabels = {
  title: string;
  intro: string;
  proposal: string;
  original: string;
  useProposal: string;
  useOriginal: string;
  reset: string;
  changed: string;
  score: string;
  save: string;
  saving: string;
  saved: string;
  errors: { limit: string; window: string; generic: string };
  noChange: string;
};

const FIELD = "w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * Every bullet of the delivered CV, one choice at a time: keep the proposal, go back to the original sentence or write your own.
 * The score shown is what the same rules would give the document with these choices; saving is one update, however many bullets changed.
 */
export function CvGuidedEditor({ token, roles, labels }: { token: string; roles: GuidedRole[]; labels: GuidedLabels }) {
  const router = useRouter();
  const all = roles.flatMap((r) => r.items);
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(all.map((i) => [i.key, i.current])));
  const [preview, setPreview] = useState<{ score: number; delta: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const changed = all.filter((i) => (text[i.key] ?? i.current) !== i.current);
  const overrides = Object.fromEntries(changed.map((i) => [i.key, text[i.key]]));

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (changed.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreview(null);
      return;
    }
    timer.current = setTimeout(async () => {
      const r = await previewBulletChoices(token, overrides).catch(() => null);
      if (r?.ok && r.score !== undefined && r.delta !== undefined) setPreview({ score: r.score, delta: r.delta });
    }, 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(overrides), token]);

  const save = () => {
    setError(null);
    start(async () => {
      const r = await saveBulletChoices(token, overrides);
      if (!r.ok) {
        setError(labels.errors[r.code ?? "generic"]);
        return;
      }
      track("cv_guided_save", { n: changed.length });
      setDone(true);
      router.refresh();
    });
  };

  return (
    <section id="cv-guided" aria-labelledby="guided-title" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6">
      <h2 id="guided-title" className="font-display text-2xl font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.intro}</p>
      <div className="mt-5 space-y-6">
        {roles.map((r, ri) => (
          <div key={ri}>
            <h3 lang="en" className="text-sm font-semibold text-text">{r.title}, {r.company}</h3>
            <ul className="mt-2 space-y-4">
              {r.items.map((it) => {
                const v = text[it.key] ?? it.current;
                const isChanged = v !== it.current;
                return (
                  <li key={it.key} className="rounded-xl border border-line p-3">
                    <textarea lang="en" rows={3} maxLength={300} value={v} aria-label={`${r.company} ${it.key}`} onChange={(e) => setText({ ...text, [it.key]: e.target.value })} className={FIELD} />
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <button type="button" onClick={() => setText({ ...text, [it.key]: it.proposed })} disabled={v === it.proposed} className="min-h-11 rounded-full border border-line px-4 font-medium text-text hover:bg-white/[0.04] disabled:opacity-50">{labels.useProposal}</button>
                      {it.original && <button type="button" onClick={() => setText({ ...text, [it.key]: it.original! })} disabled={v === it.original} className="min-h-11 rounded-full border border-line px-4 font-medium text-text hover:bg-white/[0.04] disabled:opacity-50">{labels.useOriginal}</button>}
                      {isChanged && <button type="button" onClick={() => setText({ ...text, [it.key]: it.current })} className="min-h-11 px-3 font-medium text-text-muted underline hover:text-text">{labels.reset}</button>}
                    </div>
                    {it.original && v !== it.original && <p lang="en" className="mt-2 text-xs text-text-muted"><span className="font-semibold">{labels.original}:</span> {it.original}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || changed.length === 0} className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? labels.saving : labels.save}
        </button>
        <p role="status" className="text-sm text-text">
          {changed.length === 0 ? <span className="text-text-muted">{labels.noChange}</span> : <>{fill(labels.changed, { n: changed.length })}{preview ? ` · ${fill(labels.score, { score: preview.score, delta: preview.delta > 0 ? `+${preview.delta}` : String(preview.delta) })}` : ""}</>}
          {done && <span className="ml-2 text-accent-strong">{labels.saved}</span>}
        </p>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
