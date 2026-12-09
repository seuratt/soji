"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { fill, type ProCopy } from "@/lib/pro/copy";
import { joinProWaitlist, type LaunchedNotice } from "@/app/actions/pro-waitlist";
import { rememberProSeat } from "@/lib/pro/gate-storage";

type JoinError = "email" | "consent" | "rate" | "mail" | "server";

/** Seat counter: real numbers from the server (spec §1, "X de 50"). */
export function SeatBar({ taken, total, label, after, className }: { taken: number; total: number; label?: string; after?: string; className?: string }) {
  const pct = Math.min(100, Math.round((taken / total) * 100));
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <div className="flex justify-between gap-3 text-[13px] text-text-muted">
          <span>{fill(label, { taken, total })}</span>
          {after && <span>{after}</span>}
        </div>
      )}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={taken} aria-label={fill(label ?? "{taken}/{total}", { taken, total })}>
        <span className="block h-full min-w-1.5 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/**
 * Founder waitlist form (spec §2 "Estados do formulário"). Double opt-in: the server sends a confirmation e-mail; the answer is
 * the same whether or not the e-mail was already on the list. The consent box is required. `company` is a honeypot.
 */
/** The part of the /pro copy the waitlist form uses (the apply popup sends only this to the browser). */
export type WaitlistCopy = { hero: Pick<ProCopy["hero"], "placeholder" | "cta" | "consent" | "privacy">; form: ProCopy["form"] };

export function WaitlistForm({ c, locale, source, job, onSent, className, id = "pro-email" }: { c: WaitlistCopy; locale: string; source: string; job?: string; onSent?: () => void; className?: string; id?: string }) {
  const [state, setState] = useState<"idle" | "sent" | JoinError>("idle");
  // Public launch (QA 2026-12-07): a page rendered before the switch went on answers with the App sign-up instead of an error.
  const [launched, setLaunched] = useState<LaunchedNotice | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className={cn("w-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await joinProWaitlist(fd);
          if (!r.ok && r.error === "launched") {
            setLaunched(r.launch);
            return;
          }
          setState(r.ok ? "sent" : r.error);
          if (r.ok) {
            // Any founder sign-up (the /pro page too): the apply popup stops asking this browser for a seat.
            rememberProSeat();
            onSent?.();
          }
        });
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="source" value={source} />
      {job && <input type="hidden" name="job" value={job} />}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-white/[0.14] bg-white/[0.035] p-1.5 sm:flex-row">
        <label className="sr-only" htmlFor={id}>
          Email
        </label>
        <input id={id} name="email" type="email" required autoComplete="email" placeholder={c.hero.placeholder} disabled={state === "sent"} className="h-11 min-w-0 flex-1 bg-transparent px-3 text-base text-text outline-none placeholder:text-text-muted" />
        <button type="submit" disabled={pending || state === "sent"} className="h-11 shrink-0 rounded-xl bg-white px-5 text-sm font-semibold text-[#09090b] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-70">
          {pending ? c.form.sending : c.hero.cta}
        </button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-left text-[12.5px] leading-snug text-text-muted">
        <input type="checkbox" name="consent" required className="mt-0.5 accent-accent" />
        <span>
          {c.hero.consent}{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-text">
            {c.hero.privacy}
          </Link>
        </span>
      </label>
      {launched ? (
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-left text-[13px] text-text">
          {launched.text}{" "}
          <a href={launched.href} className="font-semibold text-accent-strong underline underline-offset-2 hover:text-text">
            {launched.cta}
          </a>
        </p>
      ) : (
        <p role="status" aria-live="polite" className={cn("mt-2 min-h-5 text-left text-[13px]", state === "sent" ? "text-success" : "text-danger")}>
          {state === "sent" ? c.form.sent : state === "idle" ? "" : c.form.errors[state]}
        </p>
      )}
    </form>
  );
}

// "pt" alone formats like pt-BR ("€ 19"); the site is European Portuguese ("19 €").
const eur = (cents: number, locale: string) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

/** Free vs Pro cards with the monthly/yearly toggle. Prices come from the current wave (server). */
/**
 * `freeHref` / `proHref`: where the two buttons go (the waitlist form by default; the App sign-up at the public launch).
 * `fixedNote`: "Fixed price while you stay subscribed" is a founder promise (Pedro 2026-12-07); the public launch, which shows the
 * normal price, turns it off.
 */
export function PricingCards({ c, locale, wave, normal, left, badge, regionalNote, freeHref = "#join", proHref = "#join", fixedNote = true, priceNote }: { c: ProCopy; locale: string; wave: { month: number; year: number }; normal: { month: number; year: number }; left: number; badge: string; regionalNote?: string | null; freeHref?: string; proHref?: string; fixedNote?: boolean; priceNote?: string }) {
  const [yearly, setYearly] = useState(false);
  const p = c.pricing;
  return (
    <>
      <div className="mt-8 flex justify-center">
        <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.035] p-1" role="group">
          {[false, true].map((y) => (
            <button
              key={String(y)}
              type="button"
              aria-pressed={yearly === y}
              onClick={() => setYearly(y)}
              className={cn("h-9 rounded-lg px-4 text-[13.5px] font-medium text-text-muted transition-colors", yearly === y && "bg-white/[0.09] text-text")}
            >
              {y ? p.yearly : p.monthly}
              {y && <span className="ml-1.5 text-xs text-accent-strong">{p.yearlyNote}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-8 grid max-w-4xl items-stretch gap-4 md:grid-cols-[1fr_1.15fr]">
        <div className="order-2 flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-7 md:order-1">
          <p className="text-[15px] font-semibold">{p.freeName}</p>
          <p className="mt-1.5 text-sm text-text-muted">{p.freeDesc}</p>
          <p className="mt-6 flex items-baseline gap-2">
            <strong className="text-5xl font-semibold tracking-[-0.04em]">{p.freePrice}</strong>
            <span className="text-sm text-text-muted">{p.freeSuffix}</span>
          </p>
          <Points items={p.freePoints} />
          <a href={freeHref} className="mt-auto flex h-11 items-center justify-center rounded-xl border border-white/[0.14] text-sm font-semibold hover:bg-white/[0.05]">
            {p.freeCta}
          </a>
        </div>
        <div className="relative order-1 flex flex-col rounded-2xl border border-accent/55 bg-[linear-gradient(180deg,rgba(99,102,241,0.09),transparent_45%)] p-7 shadow-[0_0_0_1px_rgba(99,102,241,0.25),0_30px_90px_-30px_rgba(99,102,241,0.55)] md:order-2">
          <p className="flex items-center justify-between gap-3 text-[15px] font-semibold">
            {p.proName}
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">{fill(badge, { left })}</span>
          </p>
          <p className="mt-1.5 text-sm text-text-muted">{p.proDesc}</p>
          <p className="mt-6 flex flex-wrap items-baseline gap-2.5">
            {wave.month !== normal.month && <s className="text-xl text-text-muted">{eur(yearly ? normal.year : normal.month, locale)}</s>}
            <strong className="text-5xl font-semibold tracking-[-0.04em]">{eur(yearly ? wave.year : wave.month, locale)}</strong>
            <span className="text-sm text-text-muted">{yearly ? p.year : p.month}</span>
          </p>
          {fixedNote && <p className="mt-1.5 text-[13px] text-accent-strong">{p.fixed}</p>}
          {priceNote && <p className="mt-1.5 text-[13px] text-text-muted">{priceNote}</p>}
          {regionalNote && (
            <p className="mt-1 text-[13px] text-text-muted">
              <b className="font-semibold text-text">{p.regionalLabel}.</b> {regionalNote}
            </p>
          )}
          <Points items={p.proPoints} accent />
          <a href={proHref} className="mt-auto flex h-11 items-center justify-center rounded-xl bg-white text-sm font-semibold text-[#09090b] hover:bg-white/90">
            {p.proCta}
          </a>
        </div>
      </div>
    </>
  );
}

export function Points({ items, accent }: { items: string[]; accent?: boolean }) {
  return (
    <ul className="my-6 flex flex-col gap-2.5 text-sm text-text/85">
      {items.map((x) => (
        <li key={x} className="flex gap-2.5 leading-snug">
          <span className={cn("mt-px grid size-4 shrink-0 place-items-center rounded-full", accent ? "bg-accent-soft text-accent-strong" : "bg-white/[0.08] text-text-muted")}>
            <Check className="size-3" strokeWidth={2.5} aria-hidden />
          </span>
          {x}
        </li>
      ))}
    </ul>
  );
}
