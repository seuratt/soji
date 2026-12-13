"use client";

import { useCallback, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Sparkles } from "lucide-react";
import { TextArrow } from "@/components/text-arrow";
import { PopupShell } from "@/components/popup-shell";
import { WaitlistForm, type WaitlistCopy } from "@/components/pro/pro-parts";
import { fill, type ProCopy } from "@/lib/pro/copy";
import { track } from "@/lib/track";
import { applyRegisterHref, dailyCents, eurFromCents, hideProGateToday, skipProGate } from "@/lib/pro/gate-storage";
import type { MatchPopupProps } from "@/lib/job-match/props";
import { fillMatch, isLowMatch, moreLine, verdictOf } from "@/lib/job-match/fill";
import { MATCH_CARD_ID, getMatchResult, openMatchCard, sendMatchEvent, subscribeMatch, wasJobMatched } from "@/lib/job-match/client-store";

/**
 * SOJI Pro popup on every "Apply" click (spec POPUP_PRO_CANDIDATAR_2026-11-26; Pedro: everyone, no A/B test). It never blocks the
 * application: "Continue to the application" (and "Don't show again today") go on to the form or the employer's site.
 * Funnel audit 2026-12-11 (F0.6): the X and Esc only CLOSE the popup; they no longer send the person to the employer's site.
 * Skipped for paid accounts (the App marks the browser) and for the rest of the day after "Don't show again today".
 * While subscriptions are closed the primary action saves a founder seat together with the job (double opt-in e-mail); once the
 * App, billing and sign-ups are on (mode "open") it goes straight to the free week, with no code change.
 */

/** `match`: the "your match with this job" line (switch job_match_card); null/absent while the switch is off. */
export type ProApplyGate = { copy: { popup: ProCopy["applyPopup"]; waitlist: WaitlistCopy }; locale: string; mode: "open" | "seat"; monthCents: number; match?: MatchPopupProps | null; ondaB?: { price: string; unit: string; was: string | null; wasLabel: string | null; terms: string; matchCta: string; matchNote: string } | null };
export type ApplyJob = { ref: string; title: string };

/** The newsletter / CV popup's once-per-session flag: after this popup, no second popup in the same visit. */
const POPUP_SESSION_KEY = "soji-newsletter-popup-seen";

/**
 * `intercept(e, job, go)` in an Apply click handler: shows the popup and returns true (the caller must not navigate), or returns
 * false and lets the click through. `go` runs when the person continues. Modified clicks (new tab) always go through.
 */
export function useProApplyGate(gate: ProApplyGate | null) {
  const [open, setOpen] = useState<{ job: ApplyJob; go: () => void } | null>(null);

  const intercept = useCallback(
    (e: MouseEvent, job: ApplyJob, go: () => void) => {
      if (!gate || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || skipProGate(gate.mode)) return false;
      // Checked with the match card in this visit (switch job_match_card): the visitor has seen the Pro line already, so
      // Apply goes straight to the listing (Pedro, 2026-12-05). The click is still counted as before.
      if (gate.match && wasJobMatched(job.ref)) return false;
      e.preventDefault();
      try {
        window.sessionStorage.setItem(POPUP_SESSION_KEY, "1");
      } catch {
        /* ignore */
      }
      setOpen({ job, go });
      track("pro_popup_view", { job: job.ref.slice(0, 80) });
      return true;
    },
    [gate],
  );

  // Portal: an Apply button can sit in a bar with backdrop-blur, which would trap a fixed popup inside the bar.
  const dialog: ReactNode =
    open && gate ? createPortal(
      <ProApplyDialog
        gate={gate}
        job={open.job}
        onContinue={(via) => {
          track("pro_popup_continue", { job: open.job.ref.slice(0, 80), via });
          const go = open.go;
          setOpen(null);
          go();
        }}
        onDismiss={() => {
          track("pro_popup_dismiss", { job: open.job.ref.slice(0, 80) });
          setOpen(null);
        }}
        onMatch={() => {
          // "See your match first": close without going on to the application, and open the card on this page
          // (counted as match_popup_click by PopupMatch).
          setOpen(null);
          openMatchCard();
        }}
      />,
      document.body,
    ) : null;

  return { intercept, dialog };
}

/** Exported for the tests (launch-entry.test.ts); pages use `useProApplyGate`. */
export function ProApplyDialog({ gate, job, onContinue, onDismiss, onMatch }: { gate: ProApplyGate; job: ApplyJob; onContinue: (via: "button" | "hide") => void; onDismiss?: () => void; onMatch: () => void }) {
  const c = gate.copy.popup;
  const [step, setStep] = useState<"offer" | "seat" | "saved">("offer");
  const close = useCallback(() => (onDismiss ?? (() => onContinue("button")))(), [onDismiss, onContinue]);
  const ref = job.ref.slice(0, 80);
  return (
    <PopupShell titleId="pro-apply-title" closeLabel={c.close} onClose={close} focusSelector={step === "offer" ? "[data-primary]" : step === "seat" ? "input[type=email]" : "[data-continue]"}>
      <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent-strong">
        <Sparkles className="size-3.5" aria-hidden />
        {c.eyebrow}
      </p>
      <h2 id="pro-apply-title" className="mt-2 pr-12 font-display text-xl leading-tight font-semibold text-balance text-text sm:text-2xl">
        {c.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-text-muted">{fill(c.body, { job: job.title })}</p>
      {gate.match && step === "offer" && <PopupMatch match={gate.match} jobRef={job.ref} locale={gate.locale} onOpen={onMatch} />}

      {step === "offer" ? (
        <>
          <ul className={`${gate.match ? "mt-3" : "mt-4"} grid gap-1.5 text-sm text-text/85`}>
            {c.points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <div className={gate.match ? "mt-3" : "mt-5"}>
            {gate.ondaB ? (
              <>
                <p className="flex flex-wrap items-baseline gap-2 tabular-nums">
                  {gate.ondaB.was && (
                    <s className="text-base text-text-muted">
                      <span className="sr-only">{gate.ondaB.wasLabel} </span>
                      <span aria-hidden>{gate.ondaB.was}</span>
                    </s>
                  )}
                  <span className="text-lg font-semibold text-text">{gate.ondaB.price}</span>
                  <span className="text-sm text-text/80">{gate.ondaB.unit}</span>
                </p>
                <p className="mt-0.5 text-sm text-text/80">{gate.ondaB.terms}</p>
              </>
            ) : (
              <>
                <p className="text-lg font-semibold text-text tabular-nums">{fill(c.perDay, { price: eurFromCents(dailyCents(gate.monthCents), gate.locale, 2) })}</p>
                <p className="mt-0.5 text-sm text-text/80">{fill(c.terms, { month: eurFromCents(gate.monthCents, gate.locale, 0) })}</p>
              </>
            )}
          </div>
          {gate.mode === "open" ? (
            // Subscriptions open: straight to the free week (sign-up, then the App opens this job).
            <>
            <a
              href={applyRegisterHref(gate.locale, job.ref)}
              data-primary
              onClick={() => track("pro_popup_primary", { job: ref, mode: "open" })}
              className={`${gate.match ? "mt-4" : "mt-5"} block w-full rounded-full bg-accent-button px-5 py-3.5 text-center text-base font-semibold text-white transition-colors hover:opacity-90`}
            >
              {c.primaryOpen}
            </a>
            <p className="mt-2 text-center text-[13px] leading-snug text-text/80">{c.primaryHint}</p>
            </>
          ) : (
            <button
              type="button"
              data-primary
              onClick={() => {
                track("pro_popup_primary", { job: ref, mode: "seat" });
                setStep("seat");
              }}
              className={`${gate.match ? "mt-4" : "mt-5"} w-full rounded-full bg-accent-button px-5 py-3.5 text-base font-semibold text-white transition-colors hover:opacity-90`}
            >
              {c.primary}
            </button>
          )}
        </>
      ) : (
        <div className="mt-4">
          <p className="text-sm leading-relaxed text-text/85">{step === "saved" ? c.savedNote : c.seatNote}</p>
          <p className="mt-2 text-sm text-text/80">
            {fill(c.perDay, { price: eurFromCents(dailyCents(gate.monthCents), gate.locale, 2) })} · {fill(c.terms, { month: eurFromCents(gate.monthCents, gate.locale, 0) })}
          </p>
          <WaitlistForm c={gate.copy.waitlist} locale={gate.locale} source="apply" job={job.ref} id="pro-apply-email" className="mt-3" onSent={() => {
              setStep("saved");
              track("pro_popup_seat", { job: ref });
            }}
          />
        </div>
      )}

      {/* After the seat is saved, going on with the application is the next step: it becomes the main button. */}
      <button
        type="button"
        data-continue
        onClick={() => onContinue("button")}
        className={
          step === "saved"
            ? `${gate.match ? "mt-2" : "mt-3"} min-h-12 w-full rounded-full bg-accent-button px-5 text-base font-semibold text-white transition-colors hover:opacity-90`
            : `${gate.match ? "mt-2" : "mt-3"} min-h-11 w-full rounded-full border border-line px-5 text-sm font-medium text-text-muted transition-colors hover:text-text`
        }
      >
        {c.continue}
      </button>
      <div className={`${gate.match ? "mt-0" : "mt-2"} text-center`}>
        <button
          type="button"
          onClick={() => {
            hideProGateToday();
            track("pro_popup_hide_today", { job: ref });
            onContinue("hide");
          }}
          className="min-h-11 px-3 text-xs text-text-muted underline underline-offset-2 hover:text-text"
        >
          {c.hideToday}
        </button>
      </div>
    </PopupShell>
  );
}

/**
 * The match card's line inside the popup (switch job_match_card). After a check on this page: the % and the SOJI Pro sentence.
 * Before: an entry to the free check, shown only when the page has the card. Popup behaviour otherwise unchanged.
 */
function PopupMatch({ match, jobRef, locale, onOpen }: { match: MatchPopupProps; jobRef: string; locale: string; onOpen: () => void }) {
  const result = useSyncExternalStore(subscribeMatch, () => getMatchResult(jobRef), () => null);
  const [hasCard] = useState(() => typeof document !== "undefined" && !!document.getElementById(MATCH_CARD_ID));
  if (result) {
    return (
      // Compact, so the popup's buttons stay above the fold on a 667px-tall phone.
      <div className="mt-3 rounded-xl border border-accent/40 bg-accent-soft/40 px-3 py-2">
        <p className="text-sm font-semibold text-text tabular-nums">
          {fillMatch(match.copy.popup.result, { percent: result.percent })} · {match.copy.verdict[verdictOf(result.percent)]}
        </p>
        <p className="mt-0.5 text-xs leading-snug text-text/85">{moreLine(match.copy, result.more, isLowMatch(result.percent), locale)}</p>
      </div>
    );
  }
  if (!hasCard) return null;
  return (
    <button
      type="button"
      onClick={() => {
        sendMatchEvent("match_popup_click", locale, { job: jobRef.slice(0, 80) });
        onOpen();
      }}
      // A compact link, not a box: with it the popup must still fit on a 667px-tall phone.
      className="mt-0.5 flex min-h-11 w-full items-center gap-1.5 text-left text-[13px] leading-snug font-medium text-accent-strong underline underline-offset-2 hover:text-text"
    >
      {match.copy.popup.entry}
      <TextArrow />
    </button>
  );
}
