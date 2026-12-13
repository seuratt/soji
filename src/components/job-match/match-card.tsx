"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Minus, Sparkles } from "lucide-react";
import { TextArrow } from "@/components/text-arrow";
import { WaitlistForm } from "@/components/pro/pro-parts";
import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import { applyRegisterHref } from "@/lib/pro/gate-storage";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { MAX_RESUME_BYTES, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import { fillMatch, isLowMatch, moreLine, verdictOf } from "@/lib/job-match/fill";
import type { MatchCopy } from "@/lib/job-match/copy";
import type { MatchApply, MatchCardProps } from "@/lib/job-match/props";
import { TrackLink } from "@/components/track-link";
import type { MatchResponse } from "@/lib/job-match/run";
import type { Gap, Reason } from "@/lib/job-match/score";
import { MATCH_CARD_ID, OPEN_CARD_EVENT, markJobMatched, sendMatchEvent, setMatchResult, setPickedCountry } from "@/lib/job-match/client-store";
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

/** Phones and tablets: no keyboard pops up on open, and the upload comes first. */
const isTouch = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

const TAP = "inline-flex min-h-11 items-center";
// w-full min-w-0: a long country name or file name must never widen the page on a 320px phone.
const FIELD = "w-full min-w-0 rounded-xl border border-line bg-surface text-base font-normal text-text";

/** "Apply to this job" under the result: the same address and click counting as the page's own Apply button, without the popup. */
function ApplyHere({ apply, label }: { apply: MatchApply; label: string }) {
  const cls = `${TAP} justify-center rounded-full border border-line px-5 text-sm font-semibold text-text transition-colors hover:bg-surface`;
  if (apply.kind === "internal") {
    return (
      <TrackLink href={apply.href} event="apply_click" eventParams={{ ...apply.params, source: "match" }} className={`${cls} gap-1.5`}>
        {label}
        <TextArrow />
      </TrackLink>
    );
  }
  return (
    <a href={apply.href} target="_blank" rel="noopener" className={`${cls} gap-1.5`}>
      {label}
      <ArrowUpRight aria-hidden="true" className="size-[1em] shrink-0" strokeWidth={2.25} />
    </a>
  );
}

/**
 * "Your match with this job" (switch job_match_card): paste or upload a CV, pick a country, get the CV Review's rule-based
 * reading of this role (%, verdict, up to 3 reasons, up to 3 gaps) and the SOJI Pro line. A client island: the job page around it
 * is the same for everyone and keeps its cache; nothing runs until the visitor opens the card. With a CV already kept in this tab,
 * opening the card runs the check straight away.
 */
export function JobMatchCard({ section, slug, locale, jobRef, copy: c, gate, apply }: MatchCardProps & { gate: ProApplyGate | null }) {
  const [state, setState] = useState<State>({ step: "closed" });
  const [country, setCountry] = useState("WW");
  const [seat, setSeat] = useState(false);
  // The CV kept in this tab (sessionStorage only), so other job pages fill the card in.
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const root = useRef<HTMLElement>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const geoAsked = useRef(false);
  // The country is the visitor's choice, or the geo guess; until either is known the server uses its own geo header.
  const countryKnown = useRef(false);
  const countryPicked = useRef(false);
  const countryRef = useRef(country);
  const stepRef = useRef(state.step);
  useEffect(() => {
    countryRef.current = country;
    stepRef.current = state.step;
  });

  const run = useCallback(async (fd: FormData) => {
    fd.set("section", section);
    fd.set("slug", slug);
    fd.set("locale", locale);
    if (!countryKnown.current) fd.set("country", "");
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
        markJobMatched(jobRef);
        setPickedCountry(countryPicked.current ? String(fd.get("country") ?? "") : "");
      } else setState({ step: "error", error: data && !data.ok && data.error in c.errors ? data.error : "unavailable" });
    } catch {
      setState({ step: "error", error: "unavailable" });
    }
  }, [section, slug, locale, jobRef, c.errors]);

  const open = useCallback((via: "card" | "popup") => {
    // One offer at a time: once the card is open, the CV check / newsletter popup does not come up in this visit.
    try {
      window.sessionStorage.setItem(CV_POPUP_SESSION_KEY, "1");
    } catch {
      /* storage blocked: the popup may still show */
    }
    if (via === "card") sendMatchEvent("match_card_click", locale, { job: jobRef.slice(0, 80) });
    const kept = loadSessionCv();
    if (kept) {
      setText((cur) => cur || kept);
      setPrefilled(true);
      setSaved(true);
    }
    const wasClosed = stepRef.current === "closed";
    if (wasClosed && kept) {
      // A CV is already kept in this tab: one click is enough, the result shows straight away.
      const fd = new FormData();
      fd.set("text", kept);
      fd.set("country", countryRef.current);
      void run(fd);
    } else if (wasClosed) setState({ step: "form" });
    requestAnimationFrame(() => {
      root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (!kept && !isTouch()) root.current?.querySelector<HTMLElement>("textarea")?.focus({ preventScroll: true });
    });
  }, [locale, jobRef, run]);

  // The picked country belongs to this job's card: a new job page starts from the geo guess again, and the "Can I apply?"
  // block comes back (QA round 3: reset, not carried over).
  useEffect(() => {
    setPickedCountry("");
    return () => setPickedCountry("");
  }, [jobRef]);

  // The apply popup's "see your match first" opens this card.
  useEffect(() => {
    const onOpen = () => open("popup");
    window.addEventListener(OPEN_CARD_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CARD_EVENT, onOpen);
  }, [open]);

  // Pre-select the visitor's country once the card is open (geo header, read for that answer only); they can change it.
  useEffect(() => {
    if (state.step === "closed" || geoAsked.current) return;
    geoAsked.current = true;
    fetch("/api/geo-country")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { country?: string | null } | null) => {
        if (d?.country && !countryPicked.current && COUNTRY_CODES.includes(d.country)) {
          setCountry(d.country);
          countryKnown.current = true;
        }
      })
      .catch(() => {});
  }, [state.step]);

  // After a check: move focus to the result so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (state.step === "done") resultHeading.current?.focus({ preventScroll: true });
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
    const file = fd.get("file");
    if (file && typeof file === "object" && file.size === 0) fd.delete("file");
    // Too big to upload: say so now, unless there is pasted text to use instead.
    else if (file && typeof file === "object" && file.size > MAX_RESUME_BYTES) {
      if (String(fd.get("text") ?? "").trim().length < MIN_TEXT_CHARS) return setState({ step: "error", error: "size" });
      fd.delete("file");
    }
    await run(fd);
  }

  const forget = () => {
    forgetSessionCv();
    setText("");
    setSaved(false);
    setPrefilled(false);
  };
  const forgetLink = saved ? (
    <button type="button" onClick={forget} className={`${TAP} justify-self-start text-xs text-text-muted underline underline-offset-2 hover:text-text`}>
      {c.forget}
    </button>
  ) : null;

  const proCta = () => sendMatchEvent("pro_cta_click", locale, { job: jobRef.slice(0, 80), mode: gate?.mode ?? "none" });
  const done = state.step === "done" ? state.r : null;
  const blockedCountry = done?.gaps.find((g): g is Extract<Gap, { k: "country_closed" }> => g.k === "country_closed") ?? null;
  const shownGaps = done ? done.gaps.filter((g) => g.k !== "country_closed") : [];
  const low = done ? isLowMatch(done.percent) : false;
  const primary = "min-h-11 rounded-full bg-accent-button px-5 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:opacity-90";

  return (
    <section id={MATCH_CARD_ID} ref={root} aria-labelledby="job-match-title" className="mt-6 scroll-mt-24 rounded-2xl border border-accent/40 bg-accent-soft/40 p-5">
      <h2 id="job-match-title" className="flex items-center gap-2 text-base font-semibold text-text">
        <Sparkles className="size-4 text-accent-strong" aria-hidden />
        {c.title}
      </h2>
      <p className="mt-1 text-sm text-text-muted">{c.intro}</p>

      {state.step === "closed" && (
        // Outline: the page's Apply stays the only solid button.
        <button type="button" onClick={() => open("card")} className="mt-4 min-h-11 rounded-full border-2 border-accent-strong/60 px-5 text-sm font-semibold text-accent-strong transition-colors hover:bg-accent-soft">
          {c.open}
        </button>
      )}

      {(state.step === "form" || state.step === "loading" || state.step === "error") && (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3" aria-busy={state.step === "loading"}>
          {/* Phones: upload first (order-1), then "or", then paste; larger screens: paste first. */}
          <div className="order-3 grid gap-1.5 sm:order-1">
            <label className="grid gap-1 text-sm font-medium text-text">
              {c.pasteLabel}
              <textarea name="text" rows={5} maxLength={40_000} value={text} onChange={(e) => { setText(e.target.value); setPrefilled(false); }} placeholder={c.pastePlaceholder} className={`${FIELD} p-3 placeholder:text-text-muted`} />
            </label>
            {prefilled && text && <p className="text-xs text-text-muted">{c.saved}</p>}
            <p className="text-xs text-text-muted">{c.privacy}</p>
            {forgetLink}
          </div>
          <p className="order-2 text-xs text-text-muted">{c.or}</p>
          <label className="order-1 grid gap-1 text-sm font-medium text-text sm:order-3">
            {c.uploadLabel}
            <input name="file" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="w-full min-w-0 min-h-11 text-base font-normal text-text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border file:border-accent/60 file:bg-surface file:px-4 file:text-sm file:font-semibold file:text-accent-strong hover:file:bg-accent-soft" />
          </label>
          <label className="order-4 grid gap-1 text-sm font-medium text-text">
            {c.countryLabel}
            <select name="country" value={country} onChange={(e) => { setCountry(e.target.value); countryKnown.current = true; countryPicked.current = true; }} className={`${FIELD} h-11 px-3`}>
              <option value="WW">{c.anywhere}</option>
              {countries.map((x) => (
                <option key={x.code} value={x.code}>{x.name}</option>
              ))}
            </select>
          </label>
          {state.step === "error" && <p role="alert" className="order-5 text-sm text-danger">{c.errors[state.error]}</p>}
          <button type="submit" disabled={state.step === "loading"} className={`order-6 ${primary} disabled:opacity-70`}>
            {state.step === "loading" ? c.checking : c.submit}
          </button>
        </form>
      )}

      {/* Present from the first render, so the announcement is read when the result arrives. */}
      <p aria-live="polite" className="sr-only">{done ? `${c.resultReady}: ${fillMatch(c.result, { percent: done.percent })}` : ""}</p>

      {done && (
        <div className="mt-4">
          {blockedCountry && (
            <p className="mb-3 rounded-xl border border-warning/50 bg-warning/10 px-3 py-2 text-sm font-medium text-warning">
              {fillMatch(c.countryBlocked, { country: names("region", [blockedCountry.c], locale) })}
            </p>
          )}
          <p ref={resultHeading} tabIndex={-1} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl font-semibold text-text tabular-nums outline-none">
            {fillMatch(c.result, { percent: done.percent })}
            <span className="rounded-full border border-line px-2.5 py-0.5 text-sm font-semibold text-text-muted">{c.verdict[verdictOf(done.percent)]}</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full rounded-full bg-accent-strong" style={{ width: `${done.percent}%` }} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-text">{c.reasonsTitle}</h3>
              <ul className="mt-2 grid gap-1.5 text-sm text-text/85">
                {done.reasons.length ? done.reasons.map((r) => (
                  <li key={r.k} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />{lineText(c, r, locale)}</li>
                )) : <li className="text-text-muted">{c.noReasons}</li>}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text">{c.gapsTitle}</h3>
              <ul className="mt-2 grid gap-1.5 text-sm text-text/85">
                {shownGaps.length ? shownGaps.map((g) => (
                  <li key={g.k} className="flex items-start gap-2"><Minus className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />{lineText(c, g, locale)}</li>
                )) : <li className="text-text-muted">{c.noGaps}</li>}
              </ul>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-accent/40 bg-surface/60 p-4">
            <p className="text-sm font-medium leading-relaxed text-text">{moreLine(c, done.more, low, locale)}</p>
            {gate?.mode === "open" ? (
              <>{/* The free week with 1 tailored CV: Pedro's rule, never more. */}
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <a href={applyRegisterHref(locale, jobRef)} onClick={proCta} className={`${primary} flex-1`}>
                    {gate.ondaB ? gate.ondaB.matchCta : c.ctaOpen}
                  </a>
                  {apply && <ApplyHere apply={apply} label={c.applyHere} />}
                </div>
                <p className="mt-2 text-xs text-text-muted">{gate.ondaB ? gate.ondaB.matchNote : c.trialNote}</p>
              </>
            ) : gate ? (
              seat ? (
                <div className="mt-3">
                  <p className="text-sm text-text/85">{gate.copy.popup.seatNote}</p>
                  <WaitlistForm c={gate.copy.waitlist} locale={locale} source="match" job={jobRef} id="job-match-email" className="mt-3" />
                  {apply && <div className="mt-3"><ApplyHere apply={apply} label={c.applyHere} /></div>}
                </div>
              ) : (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => { proCta(); setSeat(true); }} className={`${primary} flex-1`}>
                    {c.ctaSeat}
                  </button>
                  {apply && <ApplyHere apply={apply} label={c.applyHere} />}
                </div>
              )
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <a href={`${locale === "en" ? "" : `/${locale}`}/pro?src=job-match`} onClick={proCta} className={`${TAP} gap-1.5 text-sm font-semibold text-accent-strong hover:underline`}>
                  SOJI Pro
                  <TextArrow />
                </a>
                {apply && <ApplyHere apply={apply} label={c.applyHere} />}
              </div>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4">
            <button type="button" onClick={() => { setMatchResult(jobRef, null); setText(""); setPrefilled(false); setState({ step: "form" }); }} className={`${TAP} text-xs text-text-muted underline underline-offset-2 hover:text-text`}>
              {c.again}
            </button>
            {forgetLink}
          </div>
        </div>
      )}
    </section>
  );
}
