"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { submitApplication, type ApplyState } from "@/app/actions/apply";
import { markSubscribed, track, trackSignup } from "@/lib/track";

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // same limit the server enforces
const initialState: ApplyState = { status: "idle" };

const fieldClass =
  "w-full rounded-lg border border-line bg-white/[0.03] px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none";

export function ApplyForm({ jobId, locale }: { jobId: string; locale: string }) {
  const t = useTranslations("applyForm");
  const [state, formAction, pending] = useActionState(submitApplication, initialState);
  const [fileName, setFileName] = useState<string | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status !== "success") return;
    track("generate_lead", { method: "application", locale });
    // The long form collapses into a short card: without this, a phone stays scrolled at the footer and never shows the confirmation.
    doneRef.current?.focus({ preventScroll: true });
    doneRef.current?.scrollIntoView({ block: "center" });
    if (state.alerts) {
      markSubscribed();
      trackSignup(state.alerts, { source: "apply", context: "apply", locale });
    }
  }, [state, locale]);

  if (state.status === "success") {
    return (
      <div ref={doneRef} tabIndex={-1} role="status" className="rounded-2xl border border-surface-border bg-surface p-8 text-center focus:outline-none">
        <h2 className="font-display text-2xl font-semibold text-text">{t("successTitle")}</h2>
        <p className="mt-2 text-sm text-text-muted">{t("successBody")}</p>
        {state.alerts && <p className="mt-2 text-sm text-text-muted">{t("similarOn")}</p>}
        <Link
          href="/jobs"
          className="mt-6 inline-flex rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90"
        >
          {t("backToJobs")}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="relative space-y-5 rounded-2xl border border-surface-border bg-surface p-6 sm:p-8">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="locale" value={locale} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("firstName")} required>
          <input name="firstName" required className={fieldClass} />
        </Field>
        <Field label={t("lastName")} required>
          <input name="lastName" required className={fieldClass} />
        </Field>
      </div>

      <Field label={t("email")} required>
        <input type="email" name="email" required className={fieldClass} />
      </Field>

      <Field label={t("linkedin")} required>
        <input
          name="linkedin"
          required
          placeholder={t("linkedinPlaceholder")}
          className={fieldClass}
        />
      </Field>

      <div>
        <span className="text-sm font-medium text-text">
          {t("resumeLabel")} <span className="text-accent-strong">*</span>
        </span>
        <label
          className="mt-1.5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-surface-border bg-white/[0.02] px-6 py-10 text-center transition-colors hover:bg-white/[0.04]"
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <path
              d="M11 15V3M11 3L6 8M11 3l5 5M4 15v2a2 2 0 002 2h10a2 2 0 002-2v-2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-text-muted"
            />
          </svg>
          <span className="text-sm text-text-muted">{fileName ?? t("resumeHint")}</span>
          <input
            ref={fileInputRef}
            type="file"
            name="resume"
            accept="application/pdf"
            required
            className="sr-only"
            onChange={(e) => {
              // Checked here so a big file never travels to the server: past the server-action body limit the request is refused with no useful message.
              const f = e.target.files?.[0];
              if (f && f.size > MAX_RESUME_BYTES) {
                e.target.value = "";
                setFileName(null);
                setTooLarge(true);
                return;
              }
              setTooLarge(false);
              setFileName(f?.name ?? null);
            }}
          />
        </label>
      </div>

      {tooLarge && <p className="text-sm font-medium text-red-500">{t("errorResumeTooLarge")}</p>}
      {state.status === "error" && (
        <p className="text-sm font-medium text-red-500">
          {t(state.message === "invalid_email"
            ? "errorInvalidEmail"
            : state.message === "missing_resume"
              ? "errorMissingResume"
              : state.message === "invalid_resume_type"
                ? "errorInvalidResumeType"
                : state.message === "resume_too_large"
                  ? "errorResumeTooLarge"
                  : state.message === "missing_fields"
                    ? "errorMissingFields"
                    : "errorGeneric")}
        </p>
      )}

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-text">
        <input type="checkbox" name="similarJobs" className="mt-0.5 size-4 shrink-0 accent-accent" />
        <span>{t("similarJobs")}</span>
      </label>

      <p className="text-xs leading-relaxed text-text-muted">
        {t.rich("privacyNote", {
          link: (chunks) => (
            <Link href="/privacy" className="underline hover:text-text">
              {chunks}
            </Link>
          ),
        })}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-accent-button px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-text">
        {label} {required && <span className="text-accent-strong">*</span>}
      </span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
