"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { FileCheck2, Lock } from "lucide-react";
import { PopupShell } from "@/components/popup-shell";
import { TextArrow } from "@/components/text-arrow";
import { lineText } from "@/components/job-match/match-card";
import { track } from "@/lib/track";
import { MAX_RESUME_BYTES, MIN_TEXT_CHARS } from "@/lib/cv/constants";
import { matchCopy, type MatchCopy } from "@/lib/job-match/copy";
import { cvFitCopy } from "@/lib/job-match/cvfit-copy";
import { cvFitRegisterHref, type CvFitLevel, type CvFitResponse } from "@/lib/job-match/cvfit";
import type { JobSection } from "@/lib/job-extras/similar";

type Ok = Extract<CvFitResponse, { ok: true }>;
type State = { step: "form" | "loading" } | { step: "error"; error: keyof MatchCopy["errors"] } | { step: "done"; r: Ok };

const TITLE_ID = "cvfit-title";
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
const FIELD = "w-full min-w-0 rounded-xl border border-line bg-surface text-base font-normal text-text";
const LEVEL_TONE: Record<CvFitLevel, string> = {
  strong: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  good: "border-accent/40 bg-accent-soft text-accent-strong",
  weak: "border-amber-400/40 bg-amber-400/10 text-amber-300",
};

/** Results come in one after another: fade + 8px rise, 50ms apart. Nothing moves with prefers-reduced-motion. */
function staggerIn(root: HTMLElement | null) {
  if (!root || typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll<HTMLElement>("[data-stagger]").forEach((el, i) => {
    el.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: i * 50, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "both" });
  });
}

/**
 * "Ver como o meu CV encaixa nesta vaga" on the public job page (Pedro 2026-12-13): opens a modal on the page instead of the
 * separate CV check. Upload (PDF/Word, ≤ 5 MB) or paste → /api/jobs/cvfit (the match card's rule-based check, no AI, nothing
 * stored) → the free level (forte / bom / fraco, no number) and up to 3 things to fix → "Corrigir e candidatar na App".
 */
export function CvFitButton({ section = "ai", slug, locale, src }: { section?: JobSection; slug: string; locale: string; src: string }) {
  const t = useTranslations("cv");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }, []);
  return (
    <div className="mt-6 text-center">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          track("cv_cta_click", { src });
          track("cv_job_tailor_click", { job_slug: slug });
          setOpen(true);
        }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-accent/60 bg-accent-soft px-5 py-3 text-center text-base font-semibold text-accent-strong transition-colors hover:border-accent hover:bg-accent/20"
      >
        <FileCheck2 className="size-5 shrink-0" aria-hidden />
        {t("jobCta.inlineButton")}
      </button>
      <p className="mt-2 text-sm text-text-muted">{t("jobCta.inlineNote")}</p>
      {open && <CvFitDialog section={section} slug={slug} locale={locale} onClose={close} />}
    </div>
  );
}

function CvFitDialog({ section, slug, locale, onClose }: { section: JobSection; slug: string; locale: string; onClose: () => void }) {
  const m = matchCopy(locale);
  const c = cvFitCopy(locale);
  const [state, setState] = useState<State>({ step: "form" });
  const body = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);

  // Focus trap: Tab and Shift+Tab stay inside the dialog (PopupShell handles Escape, the backdrop and the first focus).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const dialog = body.current?.closest<HTMLElement>("[role=dialog]");
      if (!dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (state.step !== "done") return;
    staggerIn(result.current);
    result.current?.querySelector<HTMLElement>("[data-level]")?.focus({ preventScroll: true });
  }, [state]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    const pasted = String(fd.get("text") ?? "").trim();
    if (file && typeof file === "object" && file.size === 0) fd.delete("file");
    else if (file && typeof file === "object" && file.size > MAX_RESUME_BYTES) {
      // Too big to upload: say so now, unless there is pasted text to use instead.
      if (pasted.length < MIN_TEXT_CHARS) return setState({ step: "error", error: "size" });
      fd.delete("file");
    }
    if (!fd.get("file") && pasted.length < MIN_TEXT_CHARS) return setState({ step: "error", error: "short" });
    fd.set("section", section);
    fd.set("slug", slug);
    fd.set("locale", locale);
    fd.set("country", "");
    setState({ step: "loading" });
    try {
      const res = await fetch("/api/jobs/cvfit", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as CvFitResponse | null;
      if (data?.ok) {
        setState({ step: "done", r: data });
        track("cvfit_done", { job_slug: slug, level: data.level });
      } else setState({ step: "error", error: data && !data.ok && data.error in m.errors ? data.error : "unavailable" });
    } catch {
      setState({ step: "error", error: "unavailable" });
    }
  }

  const done = state.step === "done" ? state.r : null;
  const register = cvFitRegisterHref(locale, slug);

  return (
    <PopupShell titleId={TITLE_ID} closeLabel={c.close} onClose={onClose} focusSelector={done ? "[data-level]" : "input[type=file]"}>
      <div ref={body} className="max-h-[80dvh] overflow-y-auto text-left sm:max-h-[75dvh]">
        <h2 id={TITLE_ID} className="font-display pr-10 text-xl font-semibold text-pretty text-text sm:text-2xl">{c.title}</h2>
        {!done && <p className="mt-2 text-sm text-text-muted">{m.intro}</p>}

        {!done && (
          <form onSubmit={submit} className="mt-5 grid gap-4" aria-busy={state.step === "loading"}>
            <label className="grid gap-2 text-sm font-semibold text-text">
              {m.uploadLabel}
              <input
                name="file"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="w-full min-w-0 min-h-11 text-base font-normal text-text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border file:border-accent/60 file:bg-surface file:px-4 file:text-sm file:font-semibold file:text-accent-strong hover:file:bg-accent-soft"
              />
            </label>
            <p className="text-center text-xs uppercase tracking-wider text-text-muted">{m.or}</p>
            <label className="grid gap-2 text-sm font-semibold text-text">
              {m.pasteLabel}
              <textarea name="text" rows={5} placeholder={m.pastePlaceholder} className={`${FIELD} resize-y px-3.5 py-3`} />
            </label>
            {state.step === "error" && (
              <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">
                {m.errors[state.error]}
              </p>
            )}
            <button
              type="submit"
              disabled={state.step === "loading"}
              className="min-h-12 rounded-full bg-accent-button px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
            >
              {state.step === "loading" ? m.checking : m.submit}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-text-muted">
              <Lock className="size-3.5 shrink-0" aria-hidden />
              {c.privacy}
            </p>
          </form>
        )}

        <div aria-live="polite" className="sr-only">{done ? `${m.resultReady}: ${c.levelLabel} ${c.level[done.level]}` : ""}</div>

        {done && (
          <div ref={result} className="mt-5 grid gap-4">
            <div data-stagger data-level tabIndex={-1} className="rounded-2xl border border-line bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{c.levelLabel}</p>
              <p className="mt-2">
                <span className={`inline-flex items-center rounded-full border px-3 py-1 text-base font-semibold ${LEVEL_TONE[done.level]}`}>{c.level[done.level]}</span>
              </p>
              <p className="mt-2 text-sm text-text-muted">{c.levelHint[done.level]}</p>
            </div>
            <div data-stagger>
              <h3 className="text-sm font-semibold text-text">{c.gapsTitle}</h3>
              {done.gaps.length === 0 && <p className="mt-2 text-sm text-text-muted">{m.noGaps}</p>}
            </div>
            {done.gaps.length > 0 && (
              <ul className="-mt-2 grid gap-2">
                {done.gaps.map((g, i) => (
                  <li key={`${g.k}-${i}`} data-stagger className="flex gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-text">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span className="min-w-0">{lineText(m, g, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div data-stagger className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
              <a
                href={register}
                onClick={() => track("cvfit_register_click", { job_slug: slug, level: done.level })}
                className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent-button px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:opacity-90"
              >
                {c.cta}
                <TextArrow />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="min-h-12 rounded-full border border-line px-5 py-3 text-sm font-semibold text-text transition-colors hover:bg-surface"
              >
                {c.close}
              </button>
            </div>
            <div data-stagger className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {c.privacy}
              </span>
              <button type="button" onClick={() => setState({ step: "form" })} className="min-h-11 underline underline-offset-2 hover:text-text">
                {c.again}
              </button>
            </div>
          </div>
        )}
      </div>
    </PopupShell>
  );
}
