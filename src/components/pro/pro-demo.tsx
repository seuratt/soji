"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { proDemoMatches } from "@/app/actions/pro-demo";
import type { DemoResult } from "@/lib/pro/demo-match";
import type { ExplainerCopy } from "@/lib/pro/match-explainer-copy";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`));

/** Onda 2 · /pro demo: area, country and work mode → 3 real roles with their % (the App's rules, no AI), the rest blurred. */
export function ProDemo({ c, locale, areas, modes, countries, defaultCountry, signupHref }: { c: ExplainerCopy["demo"]; locale: string; areas: Option[]; modes: Option[]; countries: Option[]; defaultCountry: string; signupHref: string }) {
  const [area, setArea] = useState(areas[0]?.value ?? "");
  const [country, setCountry] = useState(defaultCountry);
  const [mode, setMode] = useState(modes[0]?.value ?? "remote");
  const [result, setResult] = useState<DemoResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const chip = (on: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
      on ? "border-accent/70 bg-accent-soft/20 text-text" : "border-white/[0.14] bg-white/[0.03] text-text-muted hover:border-white/30 hover:text-text",
    );

  return (
    <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-left sm:p-8">
      <form
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!country) return;
          start(async () => {
            const r = await proDemoMatches(locale, area, country, mode);
            setFailed(r === null);
            setResult(r);
            setAsked(mode);
          });
        }}
      >
        <fieldset>
          <legend className="text-sm font-semibold">1. {c.area}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {areas.map((o) => (
              <label key={o.value} className={chip(area === o.value)}>
                <input type="radio" name="demo-area" value={o.value} checked={area === o.value} onChange={() => setArea(o.value)} className="sr-only" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-6 sm:grid-cols-2">
          <label className="flex flex-col text-sm font-semibold">
            2. {c.country}
            <select
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-3 h-11 w-full rounded-xl border border-white/[0.14] bg-white/[0.035] px-3 text-sm font-normal text-text focus:border-accent/70 focus:outline-none"
            >
              <option value="">{c.countryPick}</option>
              {countries.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">3. {c.mode}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {modes.map((o) => (
                <label key={o.value} className={chip(mode === o.value)}>
                  <input type="radio" name="demo-mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="sr-only" />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-relaxed text-text-muted">{mode === "remote" ? c.noteRemote : c.noteOffice}</p>
          <button type="submit" disabled={pending || !country} className="h-11 shrink-0 rounded-xl bg-white px-5 text-sm font-semibold text-[#09090b] hover:bg-white/90 disabled:opacity-60">
            {pending ? c.sending : c.button}
          </button>
        </div>
      </form>

      <div aria-live="polite" aria-busy={pending}>
        {result && result.shown.length > 0 && (
          <div className="mt-8 border-t border-white/10 pt-6">
            <ul className="flex flex-col gap-3">
              {result.shown.map((j) => (
                <li key={j.href}>
                  <Link href={j.href} className="group flex items-center gap-4 rounded-xl border border-white/10 p-4 hover:border-accent/50 hover:bg-white/[0.03]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{j.title}</span>
                      <span className="mt-1 block truncate text-[13px] text-text-muted">
                        {j.company} · {c.sources[j.source]}
                      </span>
                      {j.check && <span className="mt-1 block text-[13px] text-text-muted">{c.check}{j.excerpt ? ` · “${j.excerpt}”` : ""}</span>}
                    </span>
                    <Score n={j.score} band={c.bands[j.band]} label={fill(c.match, { n: j.score })} />
                  </Link>
                </li>
              ))}
            </ul>
            {result.more > 0 && (
              <div className="relative mt-3">
                <ul aria-hidden className="flex flex-col gap-3 select-none">
                  {result.locked.map((n, i) => (
                    <li key={i} className="flex items-center gap-4 rounded-xl border border-white/10 p-4">
                      <span className="flex-1 blur-[6px]">
                        <span className="block h-4 w-2/3 rounded bg-white/25" />
                        <span className="mt-2 block h-3 w-1/3 rounded bg-white/15" />
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-text-muted blur-[3px]">{n}%</span>
                    </li>
                  ))}
                </ul>
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-[linear-gradient(to_bottom,rgba(9,9,11,0.35),rgba(9,9,11,0.92))] px-6 text-center">
                  <Lock className="size-5 text-accent-strong" aria-hidden />
                  <p className="mt-2 font-semibold">{fill(c.lockedTitle, { n: result.more })}</p>
                  <p className="mt-1 max-w-sm text-[13px] text-text-muted">{c.lockedBody}</p>
                  <a href={signupHref} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-[#09090b] hover:bg-white/90">
                    {c.lockedCta}
                    <ArrowRight className="size-4" aria-hidden />
                  </a>
                </div>
              </div>
            )}
            <p className="mt-4 text-[13px] text-text-muted">{asked === "remote" ? c.noteRemote : c.noteOffice} {c.noCv}</p>
          </div>
        )}
        {result && result.shown.length === 0 && <p className="mt-8 border-t border-white/10 pt-6 text-sm text-text-muted">{c.empty}</p>}
        {failed && <p className="mt-8 border-t border-white/10 pt-6 text-sm text-text-muted">{c.error}</p>}
      </div>
    </div>
  );
}

function Score({ n, band, label }: { n: number; band: string; label: string }) {
  return (
    <span className="flex shrink-0 flex-col items-end" aria-label={`${label} · ${band}`}>
      <span className={cn("text-lg font-semibold tabular-nums", n >= 85 ? "text-emerald-300" : n >= 70 ? "text-accent-strong" : "text-text")}>{n}%</span>
      <span className="text-[12px] text-text-muted">{band}</span>
    </span>
  );
}
