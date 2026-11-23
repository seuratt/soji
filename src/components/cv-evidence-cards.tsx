"use client";

import { useState, useTransition } from "react";
import { previewEvidenceFixes, type EvidenceFixResult } from "@/app/actions/cv-review";
import { track } from "@/lib/track";

const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";

export type EvidenceLabels = {
  title: string;
  intro: string;
  cardOf: string;
  kindVolume: string;
  kindChange: string;
  number: string;
  unit: string;
  unitHint: string;
  per: Record<"total" | "day" | "week" | "month" | "year", string>;
  approx: string;
  direction: Record<"reduce" | "increase", string>;
  measure: string;
  measureHint: string;
  show: string;
  working: string;
  sentence: string;
  copy: string;
  copied: string;
  gain: string;
  noGain: string;
  notCounted: string;
  invalid: string;
  truth: string;
  more: string;
  cta: string;
  error: string;
};

type Card = { kind: "volume" | "change"; n: string; unit: string; per: "total" | "day" | "week" | "month" | "year"; approx: boolean; direction: "reduce" | "increase"; measure: string };
const blank = (): Card => ({ kind: "volume", n: "", unit: "", per: "month", approx: false, direction: "reduce", measure: "" });
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * Three bullets without a measurable result, each with a small form (how many, of what, how often). The sentence is built from what the person
 * typed, never from a guess, and the card says what it would be worth in a new check. Nothing is stored and the official score never changes.
 */
export function CvEvidenceCards({ token, bullets, remaining, labels, ctaHref }: { token: string; bullets: string[]; remaining: number; labels: EvidenceLabels; ctaHref: string }) {
  const [cards, setCards] = useState<Card[]>(bullets.map(blank));
  const [result, setResult] = useState<EvidenceFixResult | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Card>) => setCards(cards.map((c, k) => (k === i ? { ...c, ...patch } : c)));

  const show = () => {
    setError(false);
    const filled = cards.map((c, i) => ({ c, i })).filter(({ c }) => c.n.trim());
    if (filled.length === 0) return;
    start(async () => {
      const r = await previewEvidenceFixes(token, filled.map(({ c, i }) => ({ bullet: bullets[i], kind: c.kind, n: c.n, unit: c.unit, per: c.per, approx: c.approx, direction: c.direction, measure: c.measure })));
      if (!r.ok) {
        setError(true);
        return;
      }
      track("cv_evidence_preview", { n: filled.length });
      setResult(r);
    });
  };
  const copy = async (text: string, i: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(i);
      track("cv_evidence_copy");
    } catch {
      /* clipboard unavailable: the sentence is still on screen */
    }
  };

  return (
    <section id="cv-evidence" aria-labelledby="evidence-title" className="mt-10 scroll-mt-24 rounded-3xl bg-surface p-5 sm:p-6">
      <h2 id="evidence-title" className="font-display text-2xl font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-[15px] text-text-muted">{labels.intro}</p>
      <ol className="mt-5 space-y-5">
        {bullets.map((b, i) => {
          const c = cards[i];
          const item = result?.items?.find((x) => x.bullet === b);
          return (
            <li key={b} className="rounded-2xl border border-line p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{fill(labels.cardOf, { n: i + 1, total: bullets.length })}</p>
              <p lang="en" className="mt-2 rounded-xl bg-white/[0.04] p-3 text-[15px] text-text">{b}</p>
              <div role="group" className="mt-3 flex flex-wrap gap-2">
                {(["volume", "change"] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={c.kind === k} onClick={() => set(i, { kind: k })} className={`min-h-11 rounded-full border px-4 text-sm font-medium ${c.kind === k ? "border-accent-strong bg-accent-soft text-accent-strong" : "border-line text-text hover:bg-white/[0.04]"}`}>
                    {k === "volume" ? labels.kindVolume : labels.kindChange}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {c.kind === "change" && (
                  <label className="block text-sm font-medium text-text">
                    <span className="sr-only">{labels.direction.reduce}</span>
                    <select value={c.direction} onChange={(e) => set(i, { direction: e.target.value as Card["direction"] })} className={FIELD}>
                      <option value="reduce">{labels.direction.reduce}</option>
                      <option value="increase">{labels.direction.increase}</option>
                    </select>
                  </label>
                )}
                {c.kind === "change" && (
                  <label className="block text-sm font-medium text-text sm:col-span-1">
                    {labels.measure}
                    <input value={c.measure} maxLength={40} onChange={(e) => set(i, { measure: e.target.value })} className={FIELD} />
                    <span className="mt-1 block text-xs font-normal text-text-muted">{labels.measureHint}</span>
                  </label>
                )}
                <label className="block text-sm font-medium text-text">
                  {labels.number}
                  <input inputMode="decimal" value={c.n} maxLength={12} onChange={(e) => set(i, { n: e.target.value })} className={FIELD} />
                </label>
                {c.kind === "volume" && (
                  <>
                    <label className="block text-sm font-medium text-text">
                      {labels.unit}
                      <input value={c.unit} maxLength={40} onChange={(e) => set(i, { unit: e.target.value })} className={FIELD} />
                      <span className="mt-1 block text-xs font-normal text-text-muted">{labels.unitHint}</span>
                    </label>
                    <label className="block text-sm font-medium text-text">
                      <span className="sr-only">{labels.per.total}</span>
                      <select value={c.per} onChange={(e) => set(i, { per: e.target.value as Card["per"] })} className={`${FIELD} sm:mt-6`}>
                        {(["total", "day", "week", "month", "year"] as const).map((k) => <option key={k} value={k}>{labels.per[k]}</option>)}
                      </select>
                    </label>
                  </>
                )}
              </div>
              <label className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-text">
                <input type="checkbox" checked={c.approx} onChange={(e) => set(i, { approx: e.target.checked })} className="size-4" />
                {labels.approx}
              </label>
              {item && (
                <div role="status" className="mt-3 rounded-xl bg-accent-soft p-3 text-[15px]">
                  {item.sentence ? (
                    <>
                      <p className="text-xs font-semibold uppercase tracking-wide text-accent-strong">{labels.sentence}</p>
                      <p lang="en" className="mt-1 text-text">{item.sentence}</p>
                      {!item.counts && <p className="mt-1 text-sm text-text-muted">{labels.notCounted}</p>}
                      <button type="button" onClick={() => copy(item.sentence!, i)} className="mt-2 inline-flex min-h-11 items-center rounded-full border border-accent-strong px-4 text-sm font-semibold text-accent-strong hover:bg-white/[0.04]">
                        {copied === i ? labels.copied : labels.copy}
                      </button>
                    </>
                  ) : (
                    <p className="text-text-muted">{labels.invalid}</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-text-muted">{labels.truth}</p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{labels.error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={show} disabled={pending || cards.every((c) => !c.n.trim())} className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {pending ? labels.working : labels.show}
        </button>
        {result?.ok && (
          <p role="status" className="text-[15px] font-medium text-text">{result.delta ? fill(labels.gain, { n: result.delta }) : labels.noGain}</p>
        )}
      </div>
      {remaining > 0 && (
        <p className="mt-4 text-[15px] text-text">
          {fill(labels.more, { n: remaining })}{" "}
          <a href={ctaHref} className="font-semibold text-accent-strong underline">{labels.cta}</a>
        </p>
      )}
    </section>
  );
}
