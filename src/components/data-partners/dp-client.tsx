"use client";

import * as React from "react";
import Script from "next/script";
import { track } from "@/lib/track";
import {
  COMPANY_STATUSES,
  HEADCOUNTS,
  PROGRAMS,
  REFERRAL_LINK,
  TOOLS,
  eligibilityFor,
  isFreeEmail,
  type LeadError,
  type Program,
} from "@/lib/data-partners/programs";
import type { DpCopy } from "@/lib/data-partners/copy";

/** Adds `.v` to every `.in` element of the page once it scrolls into view (the /pro v3 reveal). */
export function DpReveal() {
  React.useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".dp .in");
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("v"));
      return;
    }
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("v");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}

export const Icon = ({ id, className }: { id: string; className?: string }) => (
  <svg className={`i ${className ?? ""}`} aria-hidden="true">
    <use href={`#dp-${id}`} />
  </svg>
);

/** The secondary "Already sure? Register directly" link: the referral link, untouched, in a new tab. */
export function DirectLink({ label, locale }: { label: string; locale: string }) {
  return (
    <a
      className="btn btn-g btn-lg"
      href={REFERRAL_LINK}
      target="_blank"
      rel="sponsored noopener"
      onClick={() => track("data_partner_link_clicked", { locale, placement: "form" })}
    >
      {label} <Icon id="arrow" className="arr" />
    </a>
  );
}

function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (t: string | null) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const w = window as unknown as { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void } };
    if ((!ready && !w.turnstile) || !ref.current || !w.turnstile) return;
    const id = w.turnstile.render(ref.current, {
      sitekey: siteKey,
      size: "flexible",
      theme: "dark",
      callback: (t: string) => onToken(t),
      "expired-callback": () => onToken(null),
      "error-callback": () => onToken(null),
    });
    return () => w.turnstile?.remove(id);
  }, [ready, siteKey, onToken]);
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={ref} style={{ marginTop: 18 }} />
    </>
  );
}

type FormCopy = DpCopy["form"];
type State = {
  program: Program | "";
  name: string;
  email: string;
  company: string;
  role: string;
  country: string;
  companyStatus: string;
  peakHeadcount: string;
  tools: string[];
  authority: boolean;
  privacy: boolean;
  updates: boolean;
  website: string;
};
const EMPTY: State = { program: "", name: "", email: "", company: "", role: "", country: "", companyStatus: "", peakHeadcount: "", tools: [], authority: false, privacy: false, updates: false, website: "" };
const STEP1: LeadError[] = ["name", "email", "free_email", "company", "role", "program"];

function check(s: State, step: 1 | 2): LeadError[] {
  const e: LeadError[] = [];
  if (s.name.trim().length < 2) e.push("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) e.push("email");
  else if (isFreeEmail(s.email)) e.push("free_email");
  if (s.company.trim().length < 2) e.push("company");
  if (s.role.trim().length < 2) e.push("role");
  if (!s.program) e.push("program");
  if (step === 2) {
    if (!s.authority) e.push("authority");
    if (!s.privacy) e.push("privacy");
  }
  return e;
}

/**
 * The lead form (brief §11–12). Step 1: name, work e-mail, company, role, program. Step 2 (optional details): country,
 * status, peak headcount, tools, then the authority and privacy checkboxes and the optional updates box. One submission at
 * the end. The country warning never blocks: the lead is saved either way.
 */
export function LeadForm({
  copy,
  locale,
  countries,
  turnstileKey,
  src,
  refSlug,
  privacyHref,
  initialProgram,
}: {
  copy: FormCopy;
  locale: string;
  countries: { code: string; name: string }[];
  turnstileKey: string | null;
  src: string | null;
  refSlug: string | null;
  privacyHref: string;
  initialProgram?: Program;
}) {
  const [s, setS] = React.useState<State>({ ...EMPTY, program: initialProgram ?? "" });
  const [step, setStep] = React.useState<1 | 2>(1);
  const [errors, setErrors] = React.useState<LeadError[]>([]);
  const [fail, setFail] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [token, setToken] = React.useState<string | null>(null);
  const top = React.useRef<HTMLDivElement>(null);
  // Where the visit came from (?src= slug and utm_*): kept for this tab, so a reload or a hop to another
  // language without the query still credits the outreach link that brought the company here.
  const origin = React.useRef<{ src: string | null; ref: string | null }>({ src, ref: refSlug });
  React.useEffect(() => {
    try {
      if (src || refSlug) sessionStorage.setItem("dp-origin", JSON.stringify({ src, ref: refSlug }));
      else {
        const saved = JSON.parse(sessionStorage.getItem("dp-origin") || "null") as { src?: string | null; ref?: string | null } | null;
        if (saved) origin.current = { src: saved.src ?? null, ref: saved.ref ?? null };
      }
    } catch {
      /* storage blocked: the query on this page load is all we have */
    }
  }, [src, refSlug]);

  // A program card's "Check if you qualify" (#check?p=video) preselects its program.
  React.useEffect(() => {
    const pick = (e: Event) => {
      const p = (e as CustomEvent<string>).detail;
      if ((PROGRAMS as readonly string[]).includes(p)) setS((x) => ({ ...x, program: p as Program }));
    };
    window.addEventListener("dp-program", pick);
    return () => window.removeEventListener("dp-program", pick);
  }, []);

  const set = <K extends keyof State>(k: K, v: State[K]) => {
    setS((x) => ({ ...x, [k]: v }));
    setErrors((e) => e.filter((x) => x !== k && !(k === "email" && x === "free_email")));
  };
  const has = (k: LeadError) => errors.includes(k);
  const msg = (k: LeadError) => (has(k) ? <small className="err">{copy.errors[k]}</small> : null);
  const elig = s.program && s.country ? eligibilityFor(s.program, s.country) : "unknown";

  function next(e: React.FormEvent) {
    e.preventDefault();
    const errs = check(s, 1);
    setErrors(errs);
    if (errs.length) return;
    setStep(2);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = check(s, 2);
    setErrors(errs);
    if (errs.some((x) => STEP1.includes(x))) {
      setStep(1);
      return;
    }
    if (errs.length) return;
    setBusy(true);
    setFail(null);
    try {
      const r = await fetch("/api/data-partners/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...s, locale, src: origin.current.src, ref: origin.current.ref, turnstile: token }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; errors?: LeadError[] };
      if (r.ok && j.ok) {
        setDone(true);
        track("data_partner_form_submitted", { segment: s.program, country: s.country || "none", locale });
        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (j.errors?.length) {
        setErrors(j.errors);
        if (j.errors.some((x) => STEP1.includes(x))) setStep(1);
        return;
      }
      setFail(j.error === "rate" ? copy.errors.rate : j.error === "captcha" ? copy.errors.captcha : copy.errors.server);
    } catch {
      setFail(copy.errors.server);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div ref={top} className="fcard done" role="status">
        <div className="ok">
          <Icon id="check" />
        </div>
        <h3>{copy.doneTitle}</h3>
        <p>{copy.doneBody}</p>
      </div>
    );

  return (
    <div ref={top} className="fcard" style={{ scrollMarginTop: 90 }}>
      <div className="fstep">
        <span>{step === 1 ? copy.step1 : copy.step2}</span>
        <span className="bar">
          <i style={{ width: step === 1 ? "50%" : "100%" }} />
        </span>
      </div>
      {step === 1 ? (
        <form onSubmit={next} noValidate>
          <div className="fgrid">
            <div className={`fld${has("name") ? " bad" : ""}`}>
              <label htmlFor="dp-name">{copy.name}</label>
              <input id="dp-name" type="text" autoComplete="name" value={s.name} onChange={(e) => set("name", e.target.value)} maxLength={120} />
              {msg("name")}
            </div>
            <div className={`fld${has("email") || has("free_email") ? " bad" : ""}`}>
              <label htmlFor="dp-email">{copy.email}</label>
              <input id="dp-email" type="email" autoComplete="email" inputMode="email" value={s.email} onChange={(e) => set("email", e.target.value)} maxLength={191} />
              {msg("email") ?? msg("free_email") ?? <small>{copy.emailHint}</small>}
            </div>
            <div className={`fld${has("company") ? " bad" : ""}`}>
              <label htmlFor="dp-company">{copy.company}</label>
              <input id="dp-company" type="text" autoComplete="organization" value={s.company} onChange={(e) => set("company", e.target.value)} maxLength={160} />
              {msg("company")}
            </div>
            <div className={`fld${has("role") ? " bad" : ""}`}>
              <label htmlFor="dp-role">{copy.role}</label>
              <input id="dp-role" type="text" autoComplete="organization-title" placeholder={copy.rolePh} value={s.role} onChange={(e) => set("role", e.target.value)} maxLength={120} />
              {msg("role")}
            </div>
            <fieldset className={`fld full${has("program") ? " bad" : ""}`} style={{ border: 0 }}>
              <legend className="lb">{copy.program}</legend>
              <div className="seg">
                {PROGRAMS.map((p) => (
                  <label key={p}>
                    <input type="radio" name="program" value={p} checked={s.program === p} onChange={() => set("program", p)} />
                    {copy.programs[p]}
                  </label>
                ))}
              </div>
              {msg("program")}
            </fieldset>
          </div>
          <div className="hp" aria-hidden="true">
            <label>
              Website <input type="text" tabIndex={-1} autoComplete="off" value={s.website} onChange={(e) => set("website", e.target.value)} />
            </label>
          </div>
          <div className="factions">
            <button type="submit" className="btn btn-p">
              {copy.next} <Icon id="arrow" className="arr" />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} noValidate>
          <p style={{ color: "var(--muted)", fontSize: 14.5, marginBottom: 18 }}>{copy.more}</p>
          <div className="fgrid">
            <div className="fld full">
              <label htmlFor="dp-country">{copy.country}</label>
              <select id="dp-country" value={s.country} onChange={(e) => set("country", e.target.value)}>
                <option value="">{copy.countryPh}</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              {elig === "not_yet" && <div className="elig no" role="status">{copy.notYet}</div>}
              {elig === "later" && <div className="elig later" role="status">{copy.later}</div>}
              {elig === "eligible" && <div className="elig yes" role="status">{copy.eligible}</div>}
            </div>
            <fieldset className="fld full" style={{ border: 0 }}>
              <legend className="lb">{copy.status}</legend>
              <div className="seg">
                {COMPANY_STATUSES.map((v) => (
                  <label key={v}>
                    <input type="radio" name="companyStatus" value={v} checked={s.companyStatus === v} onChange={() => set("companyStatus", v)} />
                    {copy.statuses[v]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="fld">
              <label htmlFor="dp-head">{copy.headcount}</label>
              <select id="dp-head" value={s.peakHeadcount} onChange={(e) => set("peakHeadcount", e.target.value)}>
                <option value="">{copy.headcountPh}</option>
                {HEADCOUNTS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="fld full" style={{ border: 0 }}>
              <legend className="lb">{copy.tools}</legend>
              <div className="seg">
                {TOOLS.map((t) => (
                  <label key={t}>
                    <input
                      type="checkbox"
                      checked={s.tools.includes(t)}
                      onChange={(e) => set("tools", e.target.checked ? [...s.tools, t] : s.tools.filter((x) => x !== t))}
                    />
                    {copy.toolNames[t]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="checks">
            <label className="ck">
              <input type="checkbox" checked={s.authority} onChange={(e) => set("authority", e.target.checked)} aria-invalid={has("authority")} />
              <span>
                {copy.authority}
                {msg("authority")}
              </span>
            </label>
            <label className="ck">
              <input type="checkbox" checked={s.privacy} onChange={(e) => set("privacy", e.target.checked)} aria-invalid={has("privacy")} />
              <span>
                {copy.privacy}{" "}
                <a href={privacyHref} target="_blank" rel="noopener">
                  {copy.privacyLink}
                </a>
                {msg("privacy")}
              </span>
            </label>
            <label className="ck">
              <input type="checkbox" checked={s.updates} onChange={(e) => set("updates", e.target.checked)} />
              <span>{copy.updates}</span>
            </label>
          </div>
          {turnstileKey && <Turnstile siteKey={turnstileKey} onToken={setToken} />}
          {fail && (
            <p className="ferr" role="alert">
              {fail}
            </p>
          )}
          <div className="factions">
            <button type="button" className="btn btn-g" onClick={() => setStep(1)}>
              {copy.back}
            </button>
            <button type="submit" className="btn btn-p" disabled={busy || (!!turnstileKey && !token)}>
              {busy ? copy.sending : copy.send} {!busy && <Icon id="arrow" className="arr" />}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Program card button: scrolls to the form and preselects that program. */
export function PickProgram({ program, label }: { program: Program; label: string }) {
  return (
    <a
      href="#check"
      className="btn btn-g"
      style={{ marginTop: 18, height: 44, fontSize: 14.5 }}
      onClick={() => window.dispatchEvent(new CustomEvent("dp-program", { detail: program }))}
    >
      {label} <Icon id="arrow" className="arr" />
    </a>
  );
}

type Frame = { file: string; w: number; h: number };
/**
 * A still picture that turns into its animated loop once it is near the screen (the hero: once the page has
 * loaded), so the multi-megabyte loops never hold back the first paint. Reduced motion and Save-Data keep the still.
 */
export function LoopPic({
  still,
  loop,
  mobile,
  alt,
  eager,
}: {
  still: Frame;
  loop: string;
  mobile?: { still: Frame; loop: string };
  alt: string;
  eager?: boolean;
}) {
  const ref = React.useRef<HTMLImageElement>(null);
  const [moving, setMoving] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData) return;
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      const phone = mobile && window.matchMedia("(max-width:700px)").matches;
      const pre = new Image();
      pre.onload = () => setMoving(true);
      pre.src = `/data-partners/${phone ? mobile.loop : loop}`;
    };
    if (eager) {
      if (document.readyState === "complete") start();
      else window.addEventListener("load", start, { once: true });
      return () => window.removeEventListener("load", start);
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager, loop, mobile]);
  const src = (f: Frame, l: string) => `/data-partners/${moving ? l : f.file}`;
  return (
    <picture>
      {mobile && (
        <source media="(max-width:700px)" srcSet={src(mobile.still, mobile.loop)} width={mobile.still.w} height={mobile.still.h} />
      )}
      <img
        ref={ref}
        src={src(still, loop)}
        width={still.w}
        height={still.h}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
      />
    </picture>
  );
}
