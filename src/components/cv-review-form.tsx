"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Upload, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { countCvFunnel, submitCvReview, type CvSubmitState } from "@/app/actions/cv-review";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { MAX_RESUME_BYTES, TARGET_FIELDS, WORLDWIDE, cvLocale } from "@/lib/cv/constants";
import { track } from "@/lib/track";
import { Link } from "@/i18n/navigation";
import { GlassCta } from "@/components/cv-offer";
import { AUTO_ADVANCE, AnswersHidden, EMPTY_ANSWERS, LANDING_SCREENS, MatchReward, ScreenBody, ScreenHead, Switch, clearWizard, loadWizard, saveWizard, screenError, type WizardAnswers } from "@/components/cv-wizard";

const initial: CvSubmitState = { status: "idle" };
/** Which field each server/client error code is about (errors without a field stay in the summary only). */
const FIELD_OF: Record<string, string> = {
  invalid_email: "cv-email",
  missing_file: "cv-file",
  missing_area: "cv-field",
  missing_country: "cv-country",
  invalid_file_type: "cv-file",
  file_too_large: "cv-file",
  file_unreadable: "cv-file",
  file_encrypted: "cv-file",
  text_too_short: "cv-text",
  text_too_long: "cv-text",
  consent_required: "cv-consent",
};
const CV_SCREEN = LANDING_SCREENS.length - 1;
const TOTAL = LANDING_SCREENS.length - 1; // the welcome screen is not a step

const input =
  "w-full rounded-xl border border-line bg-white/[0.04] px-4 py-3.5 text-base text-text placeholder:text-text-muted focus:border-accent/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong";
const PRIMARY = "inline-flex min-h-12 items-center justify-center rounded-full bg-accent-button px-7 text-base font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60";

function validateFile(f: File): string | null {
  if (!/\.(pdf|docx)$/i.test(f.name)) return "invalid_file_type";
  if (f.size > MAX_RESUME_BYTES) return "file_too_large";
  return null;
}
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * The free check as a wizard in a dialog (designer doc §1.1, §6): a button on the landing opens it; centred modal on desktop,
 * full-screen sheet on mobile. One question per screen, `?step=N` in the URL, answers kept in sessionStorage, the browser's
 * Back button walks the screens. The landing text stays in the page, outside the dialog.
 */
export function CvReviewForm({ src = "", defaultField = "", countries, job = null, enabled = true }: { src?: string; defaultField?: string; countries: { code: string; name: string }[]; job?: { slug: string; title: string } | null; enabled?: boolean }) {
  const t = useTranslations("cv");
  const tw = useTranslations("cv.wizard");
  const locale = useLocale();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(submitCvReview, initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const started = useRef(false);
  const submitted = useRef(false);
  const moved = useRef(false);

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<WizardAnswers>({ ...EMPTY_ANSWERS, targetField: defaultField });
  const [skipped, setSkipped] = useState(false);
  const [saved, setSaved] = useState(false);
  const [screenErr, setScreenErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [chars, setChars] = useState(0);
  const [drag, setDrag] = useState(false);
  const [jobOn, setJobOn] = useState(!!job);
  const [news, setNews] = useState(false);
  const [residence, setResidence] = useState("");
  const [changeResidence, setChangeResidence] = useState(false);
  const [residenceSource, setResidenceSource] = useState("");
  const stepRef = useRef(0);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  const id = LANDING_SCREENS[step];
  const [showBar, setShowBar] = useState(false);
  const openRef = useRef<(from?: string) => void>(() => {});

  // Other buttons on the page (after the example, after the plans, at the end) open the same wizard.
  useEffect(() => {
    const onOpen = (e: Event) => openRef.current((e as CustomEvent<string>).detail || "page");
    window.addEventListener("cv:open-wizard", onOpen);
    return () => window.removeEventListener("cv:open-wizard", onOpen);
  }, []);
  // The mobile bar shows only when the hero button is off screen and no other CTA is visible.
  useEffect(() => {
    const hero = opener.current;
    if (!hero) return;
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) visible.add(en.target);
        else visible.delete(en.target);
      }
      setShowBar(visible.size === 0);
    });
    io.observe(hero);
    document.querySelectorAll("[data-cv-cta]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Restore a wizard in progress and open it when the URL asks for a step (reload, shared link) or the visitor came from a CTA.
  useEffect(() => {
    const s = loadWizard();
    const params = new URLSearchParams(window.location.search);
    const urlStep = params.has("step") ? Number(params.get("step")) : NaN;
    const a = s ? { ...s.answers, targetField: s.answers.targetField || defaultField } : null;
    // sessionStorage and the URL are only readable after hydration, so restoring them has to happen here
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (a) setAnswers(a);
    if (s) {
      setSkipped(s.skipped);
      setSaved(s.step > 0);
    }
    const fromCta = !!(params.get("src") || params.get("job") || params.get("field"));
    if (!Number.isNaN(urlStep) || fromCta) {
      const ans = a ?? EMPTY_ANSWERS;
      // never land on a screen whose earlier questions are unanswered (unless the person skipped them)
      const firstOpen = s?.skipped ? CV_SCREEN : LANDING_SCREENS.findIndex((x, i) => i > 0 && i < CV_SCREEN && screenError(x, ans));
      const want = Number.isNaN(urlStep) ? (s?.step ?? 0) : Math.min(CV_SCREEN, Math.max(0, urlStep));
      const n = firstOpen > 0 ? Math.min(want, firstOpen) : want;
      setStep(n);
      setOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.set("step", String(n));
      window.history.replaceState({ step: n }, "", url);
    }
    // Guess the residence country from the browser language (en-GB -> GB). A US guess on a pt/es page is usually just the browser default.
    const m = (navigator.language || "").match(/-([A-Za-z]{2})\b/);
    const guess = m?.[1].toUpperCase();
    if (guess && COUNTRY_CODES.includes(guess) && !(guess === "US" && locale !== "en")) {
      setResidence(guess);
      setResidenceSource("lang");
    }
    const onPop = () => {
      const p = new URLSearchParams(window.location.search);
      clearTimeout(advance.current);
      setScreenErr(null);
      moved.current = true;
      if (p.has("step")) {
        setStep(Math.min(CV_SCREEN, Math.max(0, Number(p.get("step")) || 0)));
        setOpen(true);
      } else setOpen(false);
    };
    const onHide = () => {
      if (started.current && !submitted.current) track("wizard_abandon", { step: stepRef.current });
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pagehide", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the page (e.g. to the result) must give the page its scroll back.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  // The native dialog gives the focus trap, Esc and an inert page; the page behind does not scroll while it is open.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
      track("wizard_open", { src, step: stepRef.current });
      void countCvFunnel("wizard_open", locale);
    } else if (!open && d.open) {
      d.close();
      // focus goes back to the button that opened the wizard
      opener.current?.focus();
    }
    if (!open) document.documentElement.style.overflow = "";
  }, [open, src, locale]);

  useEffect(() => {
    if (!open) return;
    if (moved.current) head.current?.focus();
    track("wizard_step_view", { step });
  }, [step, open]);

  // The first country picked in the wizard is the residence country, unless the person changes it (asked once, W-07).
  const firstCountry = answers.countries.find((c) => c !== WORLDWIDE) ?? "";
  const country = changeResidence ? residence : firstCountry || residence;
  const countrySource = changeResidence ? "user" : firstCountry ? "user" : residenceSource;

  useEffect(() => {
    if (state.status === "error") {
      track("cv_form_error", { code: state.code ?? "generic" });
      const target = state.code ? document.getElementById(FIELD_OF[state.code] ?? "") : null;
      (target ?? errorRef.current)?.focus();
    }
    if (state.status === "success" && state.token) {
      submitted.current = true;
      clearWizard();
      track("cv_submit", { locale, src, wizard: skipped ? "skipped" : "answered" });
      router.push(`/cv-review/r/${state.token}`);
    }
  }, [state, locale, src, skipped, router]);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    track("cv_form_start", { src });
    track("wizard_start", { src });
  };

  const go = (n: number, a = answers, sk = skipped) => {
    clearTimeout(advance.current);
    moved.current = true;
    setScreenErr(null);
    setStep(n);
    saveWizard(n, a, sk);
    setSaved(n > 0);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.pushState({ step: n }, "", url);
  };
  const next = (a = answers) => {
    begin();
    const e = screenError(id, a);
    setScreenErr(e);
    if (e) {
      track("wizard_error", { field: e });
      return;
    }
    track("wizard_step_complete", { step, choice: id === "goal" ? a.goal : undefined });
    void countCvFunnel(`wizard_step_${step}`, locale);
    go(step + 1, a);
  };
  const back = () => {
    clearTimeout(advance.current);
    if (step === 0) return;
    if (skipped && step === CV_SCREEN) {
      setSkipped(false);
      go(1, answers, false);
      return;
    }
    // not history.back(): after a resume the previous history entry is the page without the wizard
    go(step - 1);
  };
  const skip = () => {
    begin();
    track("wizard_skip", { step });
    void countCvFunnel("wizard_skip", locale);
    setSkipped(true);
    const a = { ...EMPTY_ANSWERS, firstName: answers.firstName, targetField: answers.targetField };
    setAnswers(a);
    go(CV_SCREEN, a, true);
  };
  const setA = (patch: Partial<WizardAnswers>) => {
    begin();
    const a = { ...answers, ...patch };
    setAnswers(a);
    setScreenErr(null);
    saveWizard(step, a, skipped);
  };
  // Single-choice screens move on after a short confirmation; Back or another tap cancels it.
  const autoAdvance = (patch: Partial<WizardAnswers>) => {
    if (!AUTO_ADVANCE.includes(id)) return;
    clearTimeout(advance.current);
    const a = { ...answers, ...patch };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    advance.current = setTimeout(() => next(a), reduce ? 150 : 350);
  };
  const openWizard = (from = "hero") => {
    begin();
    track("cv_cta_click", { placement: from });
    const n = saved ? Math.min(loadWizard()?.step ?? 0, CV_SCREEN) : 0;
    moved.current = true;
    setStep(n);
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(n));
    window.history.pushState({ step: n }, "", url);
    setOpen(true);
  };
  useEffect(() => {
    openRef.current = openWizard;
  });
  const close = () => {
    clearTimeout(advance.current);
    track("wizard_close", { step });
    const url = new URL(window.location.href);
    url.searchParams.delete("step");
    window.history.replaceState(null, "", url);
    setOpen(false);
  };

  const pick = (f: File | null) => {
    if (!f) return;
    const e = validateFile(f);
    setFileError(e);
    if (e) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      track("cv_upload_error", { code: e });
      return;
    }
    setFile(f);
    track("cv_upload", { type: /\.pdf$/i.test(f.name) ? "pdf" : "docx" });
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f && fileInput.current) {
      const dt = new DataTransfer();
      dt.items.add(f);
      fileInput.current.files = dt.files;
      pick(f);
    }
  };
  const removeFile = () => {
    setFile(null);
    setFileError(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const error = fileError ?? (state.status === "error" ? (state.code ?? "generic") : null);
  const errorText = error ? (t.has(`errors.${error}`) ? t(`errors.${error}`) : t("errors.generic")) : null;
  const errField = error ? FIELD_OF[error] : undefined;
  const bad = (fid: string) => (errField === fid ? ({ "aria-invalid": true, "aria-describedby": `${fid}-err` } as const) : {});
  const fieldError = (fid: string) =>
    errField === fid && errorText ? (
      <p id={`${fid}-err`} className="mt-1 text-sm text-danger">
        {errorText}
      </p>
    ) : null;
  const countryName = (c: string) => countries.find((x) => x.code === c)?.name ?? c;
  const titleId = `cv-w-title-${id}`;

  return (
    <>
      <div className="flex flex-col items-start gap-3 py-2 max-sm:-mx-4 max-sm:overflow-x-clip max-sm:px-4">
        <GlassCta buttonRef={opener} onClick={() => openWizard("hero")} disabled={!enabled} emoji="🔍" emojiHover="✨" label={saved ? t("hero.resume") : t("hero.cta")} />
        <p className="text-[15px] text-text-muted">{enabled ? t("hero.note") : t("hero.paused")}</p>
      </div>

      {/* Phones: once the hero button is off screen, the same action stays at the bottom (hidden while the wizard is open). */}
      {enabled && showBar && !open && (
        <div className="fixed inset-x-0 z-30 border-t border-surface-border bg-paper-soft/95 px-4 py-2 backdrop-blur-md sm:hidden" style={{ bottom: "var(--cookie-banner-h, 0px)", paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
          <button type="button" onClick={() => openWizard("bar")} className={`${PRIMARY} w-full`}>
            {saved ? t("hero.resume") : t("hero.cta")}
          </button>
        </div>
      )}

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        className="cv-dialog bg-transparent p-0 text-text"
      >
        <form
          aria-busy={pending}
          onSubmit={(e) => {
            // React 19 resets an uncontrolled form (email, file) after every action, error included, so the file vanished from the
            // hidden input while its card stayed on screen. The data is sent from here instead and nothing is reset.
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            if (mode === "file") {
              if (file) fd.set("cv", file);
              else fd.delete("cv");
            }
            startTransition(() => formAction(fd));
          }}
          className="relative flex h-full flex-col overflow-hidden border-surface-border bg-paper-soft sm:max-h-[90vh] sm:rounded-3xl sm:border">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="reportLocale" value={cvLocale(locale)} />
          <input type="hidden" name="src" value={src} />
          <input type="hidden" name="mode" value={mode} />
          {answers.firstName && <input type="hidden" name="firstName" value={answers.firstName} />}
          {job && jobOn && <input type="hidden" name="targetJobSlug" value={job.slug} />}
          {/* honeypot: real visitors never fill this */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute left-[-9999px] h-0 w-0 opacity-0" />

          <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{tw("dialogTitle")}</p>
            <button type="button" onClick={close} aria-label={tw("close")} title={tw("closeSaved")} className="flex size-11 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text">
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-8">
            {open && (
              <div key={id} className="cv-step-in">
                {id === "welcome" ? (
                  <div className="pt-2">
                    <p aria-hidden className="cv-wave text-5xl">👋</p>
                    <h2 id={titleId} ref={head} tabIndex={-1} className="font-display mt-4 text-3xl font-semibold text-text focus:outline-none">
                      {tw("welcome.title")}
                    </h2>
                    <p className="mt-2 text-text-muted">{tw("welcome.body")}</p>
                    <label htmlFor="cv-first" className="mt-6 block text-sm font-medium text-text">{tw("welcome.name")}</label>
                    <input
                      id="cv-first"
                      value={answers.firstName}
                      onChange={(e) => setA({ firstName: e.target.value.slice(0, 40) })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          next();
                        }
                      }}
                      maxLength={40}
                      autoComplete="given-name"
                      placeholder={tw("welcome.namePlaceholder")}
                      className={`${input} mt-2`}
                    />
                  </div>
                ) : id !== "cv" ? (
                  <div className="pt-2">
                    <ScreenHead id={id} n={step} total={TOTAL} headRef={head} titleId={titleId} />
                    <div className="mt-6">
                      <ScreenBody id={id} a={answers} set={setA} countries={countries} error={screenErr} labelledBy={titleId} onAutoAdvance={autoAdvance} />
                    </div>
                    <MatchReward a={answers} enabled={step > LANDING_SCREENS.indexOf("langs")} />
                  </div>
                ) : (
                  <div className="pt-2">
                    <ScreenHead id="cv" n={TOTAL} total={TOTAL} headRef={head} titleId={titleId} />
                    {!skipped && <AnswersHidden a={answers} />}
                    {!skipped && <MatchReward a={answers} enabled />}

                    {/* File or pasted text: both options always visible (W-22). */}
                    <div role="group" aria-label={t("form.fileLabel")} className="mt-6 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-white/[0.03] p-1">
                      {(["file", "text"] as const).map((mo) => (
                        <button key={mo} type="button" aria-pressed={mode === mo} onClick={() => setMode(mo)} className={`min-h-11 rounded-xl text-sm transition-colors ${mode === mo ? "bg-accent-button font-semibold text-white" : "text-text-muted hover:text-text"}`}>
                          {mo === "file" ? tw("fileTab") : tw("pasteTab")}
                        </button>
                      ))}
                    </div>

                    {mode === "file" ? (
                      <div className="mt-4">
                        {/* the native input is hidden so the button speaks the page's language (W-24) */}
                        <input ref={fileInput} id="cv-file" {...bad("cv-file")} type="file" name="cv" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => pick(e.target.files?.[0] ?? null)} className="sr-only" />
                        {file ? (
                          <div className="cv-fade-in flex items-center gap-3 rounded-2xl border border-accent-strong bg-accent-soft p-4">
                            <FileText className="size-8 shrink-0 text-accent-strong" aria-hidden />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-text">{file.name}</p>
                              <p className="text-xs text-text-muted">{kb(file.size)}</p>
                            </div>
                            <label htmlFor="cv-file" className="inline-flex min-h-11 cursor-pointer items-center px-2 text-sm font-medium text-accent-strong underline">{tw("fileReplace")}</label>
                            <button type="button" onClick={removeFile} aria-label={tw("fileRemove")} className="flex size-11 items-center justify-center rounded-full text-text-muted hover:text-text">
                              <X className="size-4" aria-hidden />
                            </button>
                          </div>
                        ) : (
                          <div
                            data-drag={drag}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDrag(true);
                            }}
                            onDragLeave={() => setDrag(false)}
                            onDrop={onDrop}
                            className="rounded-2xl border border-dashed border-surface-border bg-white/[0.02] px-6 py-7 text-center transition-colors data-[drag=true]:border-accent/60 data-[drag=true]:bg-accent-soft"
                          >
                            <Upload className="mx-auto size-6 text-text-muted" aria-hidden />
                            <label htmlFor="cv-file" className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-accent-strong px-5 text-sm font-semibold text-accent-strong hover:bg-accent-soft">
                              {tw("chooseFile")}
                            </label>
                            <p className="mt-2 text-[13px] text-text-muted">{t("form.dropHint")}</p>
                            <p className="mt-1 text-[13px] font-medium text-text">{t("form.dropPrivacy")}</p>
                          </div>
                        )}
                        {fieldError("cv-file")}
                      </div>
                    ) : (
                      <div className="mt-4">
                        <label htmlFor="cv-text" className="mb-2 block text-sm font-medium text-text">{t("form.pasteLabel")}</label>
                        <textarea
                          id="cv-text"
                          {...bad("cv-text")}
                          name="cvText"
                          rows={8}
                          maxLength={20000}
                          placeholder={t("form.pastePlaceholder")}
                          onChange={(e) => {
                            setChars(e.target.value.length);
                            if (e.target.value.length === 1) track("cv_upload", { type: "text" });
                          }}
                          className={input}
                        />
                        {fieldError("cv-text")}
                        <p className="mt-1 text-xs text-text-muted">{t("form.counter", { n: chars })}</p>
                      </div>
                    )}

                    <div className="mt-5">
                      <label htmlFor="cv-email" className="mb-2 block text-sm font-medium text-text">{t("form.email")}</label>
                      <input id="cv-email" {...bad("cv-email")} type="email" name="email" required autoComplete="email" placeholder={t("form.emailPlaceholder")} className={input} />
                      {fieldError("cv-email")}
                    </div>

                    {/* The field is asked in the wizard; only someone who skipped it is asked here. */}
                    {answers.targetField && !skipped ? (
                      <input type="hidden" name="targetField" value={answers.targetField} />
                    ) : (
                      <div className="mt-5">
                        <label htmlFor="cv-field" className="mb-2 block text-sm font-medium text-text">{t("form.targetField")}</label>
                        <select id="cv-field" name="targetField" required value={answers.targetField} onChange={(e) => setA({ targetField: e.target.value })} className={input}>
                          <option value="" disabled>{t("form.targetFieldPlaceholder")}</option>
                          {TARGET_FIELDS.map((f) => (
                            <option key={f} value={f}>{t(`fields.${f}`)}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Residence country (it sets the price band): taken from the wizard, changeable; asked only when unknown. */}
                    <input type="hidden" name="countrySource" value={countrySource} />
                    {country && !changeResidence ? (
                      <p className="mt-5 flex flex-wrap items-center gap-x-2 text-sm text-text">
                        {tw("residence", { country: countryName(country) })}
                        <button
                          type="button"
                          onClick={() => {
                            setResidence(country);
                            setChangeResidence(true);
                          }}
                          className="inline-flex min-h-11 items-center text-sm font-medium text-accent-strong underline"
                        >
                          {tw("residenceChange")}
                        </button>
                        <input type="hidden" name="country" value={country} />
                      </p>
                    ) : (
                      <div className="mt-5">
                        <label htmlFor="cv-country" className="mb-2 block text-sm font-medium text-text">{t("form.country")}</label>
                        <select
                          id="cv-country"
                          name="country"
                          required
                          value={residence}
                          onChange={(e) => {
                            setResidence(e.target.value);
                            setResidenceSource("user");
                          }}
                          aria-describedby="cv-country-help"
                          className={input}
                        >
                          <option value="" disabled>{t("form.countryPlaceholder")}</option>
                          {countries.map((c) => (
                            <option key={c.code} value={c.code}>{c.name}</option>
                          ))}
                        </select>
                        <p id="cv-country-help" className="mt-1 text-[13px] text-text-muted">{t("form.countryHelp")}</p>
                      </div>
                    )}

                    {job && jobOn && (
                      <p className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-accent-soft px-3 py-2 text-sm text-text">
                        <span>{t("form.jobTailored", { title: job.title })}</span>
                        <button type="button" onClick={() => setJobOn(false)} className="min-h-11 shrink-0 px-2 text-sm font-medium text-accent-strong underline">
                          {t("form.jobRemove")}
                        </button>
                      </p>
                    )}

                    <div className="mt-6 space-y-4 border-t border-line pt-5">
                      <label className="flex items-start gap-3 text-sm text-text-muted">
                        <input id="cv-consent" {...bad("cv-consent")} type="checkbox" name="consentAnalysis" required className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]" />
                        <span>
                          {t("form.consentAnalysis")}{" "}
                          <Link href="/privacy" className="inline-block py-1 underline hover:text-text">
                            {t("form.privacyLink")}
                          </Link>
                        </span>
                      </label>
                      {fieldError("cv-consent")}
                      <Switch id="cv-news" name="consentNewsletter" label={tw("newsletterSwitch")} hint={tw("newsletterHint")} checked={news} onChange={setNews} />
                    </div>

                    {errorText && (
                      <div ref={errorRef} tabIndex={-1} role="alert" className="mt-4 rounded-xl border border-danger/40 p-3 text-sm text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong">
                        <p className="font-medium">{t("form.errorSummary")}</p>
                        <p className="mt-1">{errorText}</p>
                      </div>
                    )}
                    <p className="mt-4 text-[13px] leading-relaxed text-text-muted">{t("form.microcopy")}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer: always visible, never covering a field (the content scrolls above it, W-27). */}
          <div className="border-t border-line bg-paper-soft px-5 py-3 sm:px-8" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
            <div className="flex items-center gap-3">
              {step > 0 && (
                <button type="button" onClick={back} className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-text-muted underline hover:text-text">
                  {tw("back")}
                </button>
              )}
              {id === "cv" ? (
                <button type="submit" disabled={pending} className={`${PRIMARY} ml-auto`}>
                  {pending ? t("form.submitting") : tw("see")}
                </button>
              ) : (
                <button type="button" onClick={() => next()} className={`${PRIMARY} ml-auto`}>
                  {id === "welcome" ? tw("welcome.start") : tw("next")}
                </button>
              )}
            </div>
            {id !== "cv" && (
              <button type="button" onClick={skip} className="mt-1 inline-flex min-h-11 items-center text-sm text-text-muted underline hover:text-text">
                {tw("skip")}
              </button>
            )}
          </div>

          {/* While the server reads the CV: what is being done, without a fake progress bar (designer doc §5.3). */}
          {pending && (
            <div role="status" aria-live="polite" className="cv-fade-in absolute inset-0 z-10 flex flex-col items-center justify-center bg-paper-soft px-8 text-center">
              <span aria-hidden className="cv-spin size-10 rounded-full border-2 border-line border-t-accent" />
              <p className="font-display mt-6 text-2xl font-semibold text-text">{tw("analysing.title")}</p>
              <ul className="mt-5 space-y-2 text-left text-sm text-text-muted">
                {(tw.raw("analysing.items") as string[]).map((x, i) => (
                  <li key={x} className="cv-fade-in flex items-center gap-2" style={{ animationDelay: `${i * 600}ms` }}>
                    <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                    {x}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs text-text-muted">{tw("analysing.note")}</p>
            </div>
          )}
        </form>
      </dialog>
    </>
  );
}

/** Text link beside the hero button: opens the wizard straight at the upload, past the questions. */
export function SkipWizardButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("cv:open-wizard", { detail: "hero_skip" }))} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-accent-strong underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
      {label}
    </button>
  );
}

/** A second (third, last) button on the landing that opens the same wizard. Marked so the mobile bar hides while it is visible. */
export function OpenWizardButton({ label, placement }: { label: string; placement: string }) {
  return (
    <div data-cv-cta className="flex py-2 max-sm:-mx-4 max-sm:overflow-x-clip max-sm:px-4">
      <GlassCta emoji="🔍" emojiHover="✨" label={label} onClick={() => window.dispatchEvent(new CustomEvent("cv:open-wizard", { detail: placement }))} />
    </div>
  );
}
