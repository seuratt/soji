"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Minus, Sparkles } from "lucide-react";
import { WaitlistForm } from "@/components/pro/pro-parts";
import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import { applyRegisterHref } from "@/lib/pro/gate-storage";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { MAX_RESUME_BYTES, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import { fillMatch, moreLine } from "@/lib/job-match/fill";
import type { MatchCopy } from "@/lib/job-match/copy";
import type { MatchCardProps } from "@/lib/job-match/props";
import type { MatchResponse } from "@/lib/job-match/run";
import type { Gap, Reason } from "@/lib/job-match/score";
import { MATCH_CARD_ID, OPEN_CARD_EVENT, sendMatchEvent, setMatchResult } from "@/lib/job-match/client-store";
import { forgetSessionCv, loadSessionCv, saveSessionCv } from "@/lib/job-match/cv-session";

type Ok = Extract<MatchResponse, { ok: true }>;
type State = { step: "closed" | "form" | "loading" } | { step: "error"; error: keyof MatchCopy["errors"] } | { step: "done"; r: Ok };

/** newsletter-popup.tsx's once-per-visit flag. */
const CV_POPUP_SESSION_KEY = "soji-newsletter-popup-seen";

const intlLocale = (l: string) => (l === "pt" ? "pt-PT" : l);
function names(type: "region" | "language", codes: string[], locale: string) {
  try {
    const dn = new Intl.DisplayNames([intlLocale(locale)], { type });
    return codes.map((c) => dn.of(c) ?? c).join(", ");
  } catch {
    return codes.join(", ");
  }
}

/** The text of one reason or gap, filled with country names, language names or the posting's words. */
export function lineText(c: MatchCopy, item: Reason | Gap, locale: string): string {
  const template = (c.reasons as Record<string, string>)[item.k] ?? (c.gaps as Record<string, string>)[item.k] ?? "";
  const v: Record<string, string> = {};
  if ("c" in item) v.country = names("region", [item.c], locale);
  if ("codes" in item) {
    if (item.k.startsWith("office") || item.k === "country_list") v.countries = names("region", item.codes, locale);
    else v.languages = names("language", item.codes, locale);
  }
  if ("words" in item) v.words = item.words.join(", ");
  return fillMatch(template, v);
}

/**
 * "Your match with this job" (switch job_match_card): paste or upload a CV, pick a country, get the CV Review's rule-based
 * reading of this role (%, up to 3 reasons, up to 3 gaps) and the SOJI Pro line. A client island: the job page around it is
 * the same for everyone and keeps its cache; nothing runs until the visitor opens the card.
 */
export function JobMatchCard({ section, slug, locale, jobRef, copy: c, gate }: MatchCardProps & { gate: ProApplyGate | null }) {
  const [state, setState] = useState<State>({ step: "closed" });
  const [country, setCountry] = useState("");
  const [seat, setSeat] = useState(false);
  // The CV kept in this tab (sessionStorage only), so other job pages fill the card in.
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const root = useRef<HTMLElement>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const geoAsked = useRef(false);

  const open = useCallback((via: "card" | "popup") => {
    setState((s) => (s.step === "closed" ? { step: "form" } : s));
    const kept = loadSessionCv();
    if (kept) {
      setText((cur) => cur || kept);
      setPrefilled(true);
      setSaved(true);
    }
    // One offer at a time: once the card is open, the CV check / newsletter popup does not come up in this visit.
    try {
      window.sessionStorage.setItem(CV_POPUP_SESSION_KEY, "1");
    } catch {
      /* storage blocked: the popup may still show */
    }
    if (via === "card") sendMatchEvent("match_card_click", locale, { job: jobRef.slice(0, 80) });
    requestAnimationFrame(() => {
      root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      root.current?.querySelector<HTMLElement>("textarea")?.focus({ preventScroll: true });
    });
  }, [locale, jobRef]);

  // The apply popup's "see your match first" opens this card.
  useEffect(() => {
    const onOpen = () => open("popup");
    window.addEventListener(OPEN_CARD_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CARD_EVENT, onOpen);
  }, [open]);

  // Pre-select the visitor's country once the form is shown (geo header, read for that answer only); they can change it.
  useEffect(() => {
    if (state.step !== "form" || geoAsked.current) return;
    geoAsked.current = true;
    fetch("/api/geo-country")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { country?: string | null } | null) => {
        if (d?.country) setCountry((cur) => cur || d.country!);
      })
      .catch(() => {});
  }, [state.step]);

  // After a check: move focus to the result so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (state.step === "done") resultHeading.current?.focus();
  }, [state.step]);

  const countries = useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try {
      dn = new Intl.DisplayNames([intlLocale(locale)], { type: "region" });
    } catch {
      /* names fall back to codes */
    }
    return COUNTRY_CODES.map((code) => ({ code, name: dn?.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, intlLocale(locale)));
  }, [locale]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("section", section);
    fd.set("slug", slug);
    fd.set("locale", locale);
    const file = fd.get("file");
    if (file && typeof file === "object" && file.size === 0) fd.delete("file");
    // Too big to upload: say so now, unless there is pasted text to use instead.
    else if (file && typeof file === "object" && file.size > MAX_RESUME_BYTES) {
      if (String(fd.get("text") ?? "").trim().length < MIN_TEXT_CHARS) return setState({ step: "error", error: "size" });
      fd.delete("file");
    }
    setState({ step: "loading" });
    try {
      const res = await fetch("/api/jobs/match", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as MatchResponse | null;
      if (data?.ok) {
        const used = data.cv ?? String(fd.get("text") ?? "");
        saveSessionCv(used);
        if (used.trim().length >= MIN_TEXT_CHARS) {
          setText(used.trim());
          setSaved(true);
        }
        setState({ step: "done", r: data });
        setMatchResult(jobRef, { percent: data.percent, blocked: data.blocked, more: data.more });
      } else setState({ step: "error", error: data && !data.ok && data.error in c.errors ? data.error : "unavailable" });
    } catch {
      setState({ step: "error", error: "unavailable" });
    }
  }

  const forget = () => {
    forgetSessionCv();
    setText("");
    setSaved(false);
    setPrefilled(false);
  };
  const forgetLink = saved ? (
    <button type="button" onClick={forget} className="justify-self-start text-xs text-text-muted underline underline-offset-2 hover:text-text">
      {c.forget}
    </button>
  ) : null;

  const proCta = () => sendMatchEvent("pro_cta_click", locale, { job: jobRef.slice(0, 80), mode: gate?.mode ?? "none" });

  return (
    <section id={MATCH_CARD_ID} ref={root} aria-labelledby="job-match-title" className="mt-6 scroll-mt-24 rounded-2xl border border-accent/40 bg-accent-soft/40 p-5">
      <h2 id="job-match-title" className="flex items-center gap-2 text-base font-semibold text-text">
        <Sparkles className="size-4 text-accent-strong" aria-hidden />
        {c.title}
      </h2>
      <p className="mt-1 text-sm text-text-muted">{c.intro}</p>

      {state.step === "closed" && (
        <button type="button" onClick={() => open("card")} className="mt-4 rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90">
          {c.open}
        </button>
      )}

      {(state.step === "form" || state.step === "loading" || state.step === "error") && (
        <form onSubmit={submit} className="mt-4 grid gap-3" aria-busy={state.step === "loading"}>
          <label className="grid gap-1 text-sm font-medium text-text">
            {c.pasteLabel}
            <textarea name="text" rows={5} maxLength={40_000} value={text} onChange={(e) => { setText(e.target.value); setPrefilled(false); }} placeholder={c.pastePlaceholder} className="rounded-xl border border-line bg-surface p-3 text-sm font-normal text-text placeholder:text-text-muted" />
          </label>
          {prefilled && text && <p className="text-xs text-text-muted">{c.saved}</p>}
          {forgetLink}
          <p className="text-xs text-text-muted">{c.or}</p>
          <label className="grid gap-1 text-sm font-medium text-text">
            {c.uploadLabel}
            <input name="file" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="text-sm font-normal text-text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-text" />
          </label>
          <label className="grid gap-1 text-sm font-medium text-text">
            {c.countryLabel}
            <select name="country" value={country} onChange={(e) => setCountry(e.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-text">
              <option value="">—</option>
              <option value="WW">{c.anywhere}</option>
              {countries.map((x) => (
                <option key={x.code} value={x.code}>{x.name}</option>
              ))}
            </select>
          </label>
          {state.step === "error" && <p role="alert" className="text-sm text-danger">{c.errors[state.error]}</p>}
          <button type="submit" disabled={state.step === "loading"} className="rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-70">
            {state.step === "loading" ? c.checking : c.submit}
          </button>
          <p className="text-xs text-text-muted">{c.privacy}</p>
        </form>
      )}

      {/* Present from the first render, so the announcement is read when the result arrives. */}
      <p aria-live="polite" className="sr-only">{state.step === "done" ? `${c.resultReady}: ${fillMatch(c.result, { percent: state.r.percent })}` : ""}</p>

      {state.step === "done" && (
        <div className="mt-4">
          <p ref={resultHeading} tabIndex={-1} className="text-2xl font-semibold text-text tabular-nums outline-none">{fillMatch(c.result, { percent: state.r.percent })}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full rounded-full bg-accent-strong" style={{ width: `${state.r.percent}%` }} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-text">{c.reasonsTitle}</h3>
              <ul className="mt-2 grid gap-1.5 text-sm text-text/85">
                {state.r.reasons.length ? state.r.reasons.map((r) => (
                  <li key={r.k} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />{lineText(c, r, locale)}</li>
                )) : <li className="text-text-muted">{c.noReasons}</li>}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text">{c.gapsTitle}</h3>
              <ul className="mt-2 grid gap-1.5 text-sm text-text/85">
                {state.r.gaps.length ? state.r.gaps.map((g) => (
                  <li key={g.k} className="flex items-start gap-2"><Minus className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />{lineText(c, g, locale)}</li>
                )) : <li className="text-text-muted">{c.noGaps}</li>}
              </ul>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-accent/40 bg-surface/60 p-4">
            <p className="text-sm font-medium leading-relaxed text-text">{moreLine(c, state.r.more, state.r.blocked, locale)}</p>
            {gate?.mode === "open" ? (
              <>{/* The free week with 1 tailored CV: Pedro's rule, never more. */}
                <a href={applyRegisterHref(locale, jobRef)} onClick={proCta} className="mt-3 block w-full rounded-full bg-accent-button px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:opacity-90">
                  {c.ctaOpen}
                </a>
                <p className="mt-2 text-xs text-text-muted">{c.trialNote}</p>
              </>
            ) : gate ? (
              seat ? (
                <div className="mt-3">
                  <p className="text-sm text-text/85">{gate.copy.popup.seatNote}</p>
                  <WaitlistForm c={gate.copy.waitlist} locale={locale} source="match" job={jobRef} id="job-match-email" className="mt-3" />
                </div>
              ) : (
                <button type="button" onClick={() => { proCta(); setSeat(true); }} className="mt-3 w-full rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90">
                  {c.ctaSeat}
                </button>
              )
            ) : (
              <a href={`${locale === "en" ? "" : `/${locale}`}/pro?src=job-match`} onClick={proCta} className="mt-3 inline-flex text-sm font-semibold text-accent-strong hover:underline">
                SOJI Pro →
              </a>
            )}
          </div>
          <button type="button" onClick={() => { setMatchResult(jobRef, null); setText(""); setPrefilled(false); setState({ step: "form" }); }} className="mt-3 text-xs text-text-muted underline underline-offset-2 hover:text-text">
            {c.again}
          </button>
          {forgetLink && <div className="mt-2 grid">{forgetLink}</div>}
        </div>
      )}
    </section>
  );
}
