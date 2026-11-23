"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Upload, X } from "lucide-react";
import { analyseCvUpload, startCvUpload } from "@/app/actions/cv-review";
import { prepareWizard } from "@/app/actions/cv-flow";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";

export type UploadLabels = {
  title: string;
  drop: string;
  dropHint: string;
  replace: string;
  paste: string;
  file: string;
  pasteLabel: string;
  pastePlaceholder: string;
  email: string;
  emailHint: string;
  consent: string;
  privacy: string;
  residence: string;
  change: string;
  submit: string;
  trust: string;
  working: string;
  phasesTitle: string;
  phasesProgress: string;
  phases: [string, string][];
  phaseError: string;
  errors: Record<string, string>;
};

const MAX_BYTES = 5 * 1024 * 1024;
const FIELD = "mt-1 w-full rounded-xl border border-surface-border bg-paper px-3 py-2.5 text-sm text-text focus-visible:outline-2 focus-visible:outline-accent";
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/**
 * The first screen of the guided flow: the upload and nothing else. Each phase of the progress screen is a real call to the server
 * (read the file, run the checks, prepare the steps), so it never shows work that has not happened.
 */
export function CvFlowUpload({ labels, countries, locale, src = "", enabled = true }: { labels: UploadLabels; countries: { code: string; name: string }[]; locale: string; src?: string; enabled?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [country, setCountry] = useState("");
  const [countrySource, setCountrySource] = useState<"lang" | "user">("lang");
  const [changeCountry, setChangeCountry] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState(-1);

  useEffect(() => {
    // The guess needs the browser; it is only a default the person can change.
    const m = (navigator.language || "").match(/-([A-Za-z]{2})\b/);
    const guess = m?.[1].toUpperCase();
    if (guess && countries.some((c) => c.code === guess) && !(guess === "US" && locale !== "en")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCountry(guess);
    }
  }, [countries, locale]);

  const pick = (f: File | null) => {
    setError(null);
    if (!f) return setFile(null);
    if (f.size > MAX_BYTES) return setError("file_too_large");
    setFile(f);
  };

  const ready = enabled && !!email && consent && !!country && (mode === "file" ? !!file : text.trim().length >= 200);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || phase >= 0) return;
    setError(null);
    setPhase(0);
    track("cv_flow_upload");
    const fd = new FormData();
    fd.set("mode", mode);
    if (mode === "file" && file) fd.set("cv", file);
    else fd.set("cvText", text);
    fd.set("email", email.trim());
    fd.set("country", country);
    fd.set("countrySource", countrySource);
    fd.set("locale", locale);
    fd.set("reportLocale", locale);
    fd.set("consentAnalysis", "on");
    fd.set("src", src || "flow2");
    try {
      const up = await startCvUpload({ status: "idle" }, fd);
      if (up.status !== "success" || !up.token) throw new Error(up.code ?? "generic");
      setPhase(1);
      const an = await analyseCvUpload(up.token);
      if (!an.ok) throw new Error("generic");
      setPhase(2);
      await prepareWizard(up.token);
      setPhase(3);
      track("cv_flow_analysed");
      router.push(`/cv-review/w/${up.token}`);
    } catch (err) {
      setPhase(-1);
      setError(err instanceof Error && labels.errors[err.message] ? err.message : "generic");
    }
  };

  if (phase >= 0) {
    return (
      <div role="status" aria-live="polite" className="rounded-3xl bg-surface p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-text">{labels.phasesTitle}</h2>
        <div className="mt-4 flex items-center justify-between text-sm font-medium text-text-muted">
          <span>{labels.phasesProgress}</span>
          <span className="text-accent-strong">{Math.round(Math.min(100, ((phase + 0.4) / labels.phases.length) * 100))}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, ((phase + 0.4) / labels.phases.length) * 100)}%` }} />
        </div>
        <ol className="mt-5 divide-y divide-line rounded-2xl border border-line bg-paper">
          {labels.phases.map(([t, d], i) => (
            <li key={t} className={`flex items-start gap-3 p-4 ${i > phase ? "opacity-50" : ""}`}>
              <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-line text-xs">
                {i < phase ? "✓" : i === phase ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : ""}
              </span>
              <span>
                <span className="block font-medium text-text">{t}</span>
                <span className="block text-sm text-text-muted">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <form onSubmit={run} className="space-y-4" noValidate>
      {mode === "file" ? (
        <div>
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0] ?? null); }}
            aria-describedby="flow-drop-hint"
            className={`flex min-h-56 w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition-colors focus-visible:outline-2 focus-visible:outline-accent ${drag ? "border-accent bg-accent-soft" : "border-accent/50 bg-surface hover:bg-white/[0.04]"}`}
          >
            {file ? (
              <>
                <FileText className="size-9 text-accent-strong" aria-hidden />
                <span className="mt-3 font-semibold text-text">{file.name}</span>
                <span className="text-sm text-text-muted">{Math.round(file.size / 1024)} KB · {labels.replace}</span>
              </>
            ) : (
              <>
                <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-accent-button text-white shadow-lg"><Upload className="size-7" aria-hidden /></span>
                <span className="mt-4 text-lg font-semibold text-text">{labels.drop}</span>
                <span id="flow-drop-hint" className="mt-1 text-sm text-text-muted">{labels.dropHint}</span>
              </>
            )}
          </button>
          <input ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
            {file && <button type="button" onClick={() => { setFile(null); if (input.current) input.current.value = ""; }} className="inline-flex min-h-11 items-center gap-1 text-sm text-text-muted underline hover:text-text"><X className="size-4" aria-hidden />{labels.replace}</button>}
            <button type="button" onClick={() => setMode("text")} className="inline-flex min-h-11 items-center text-sm text-text-muted underline hover:text-text">{labels.paste}</button>
          </div>
        </div>
      ) : (
        <div>
          <label className="block text-sm font-medium text-text">
            {labels.pasteLabel}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} maxLength={20000} placeholder={labels.pastePlaceholder} className={FIELD} />
          </label>
          <button type="button" onClick={() => setMode("file")} className="mt-1 inline-flex min-h-11 items-center text-sm text-text-muted underline hover:text-text">{labels.file}</button>
        </div>
      )}

      <label className="block text-sm font-medium text-text">
        {labels.email}
        <input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} aria-describedby="flow-email-hint" />
        <span id="flow-email-hint" className="mt-1 block text-xs font-normal text-text-muted">{labels.emailHint}</span>
      </label>

      <p className="text-sm text-text-muted">
        {country && !changeCountry ? (
          <>
            {fill(labels.residence, { country: countries.find((c) => c.code === country)?.name ?? country })}{" "}
            <button type="button" onClick={() => setChangeCountry(true)} className="underline hover:text-text">{labels.change}</button>
          </>
        ) : (
          <select value={country} onChange={(e) => { setCountry(e.target.value); setCountrySource("user"); }} aria-label={labels.residence.replace("{country}", "")} className={FIELD}>
            <option value="" disabled>{labels.residence.replace("{country}", "…")}</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        )}
      </p>

      <label className="flex items-start gap-3 text-sm text-text">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 shrink-0" required />
        <span>{labels.consent} <Link href="/privacy" className="underline">{labels.privacy}</Link></span>
      </label>

      <p role="alert" className="min-h-5 text-sm text-danger">{error ? labels.errors[error] ?? labels.errors.generic : ""}</p>
      <button type="submit" disabled={!ready} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent-button px-6 py-3 text-base font-semibold text-white hover:opacity-90 disabled:opacity-50 sm:w-auto">
        {labels.submit}
      </button>
      <p className="text-xs text-text-muted">{labels.trust}</p>
    </form>
  );
}
