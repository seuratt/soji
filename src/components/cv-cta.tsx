"use client";

import { useTranslations } from "next-intl";
import { FileCheck2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";

/** Card that sends readers to the free CV check. `field` pre-selects the area; `src` records where the visitor came from. */
export function CvCta({ src, field = "", job = "", variant = "card" }: { src: string; field?: string; job?: string; variant?: "card" | "job" | "inline" }) {
  const t = useTranslations("cv");
  const qs = new URLSearchParams({ src, ...(field ? { field } : {}), ...(job ? { job } : {}) }).toString();
  if (variant === "inline") {
    // Sits under the Apply button, clearly visible but lighter than it (outlined, not filled); never replaces or delays it.
    return (
      <div className="mt-6 text-center">
        <Link
          href={`/cv-review?${qs}`}
          onClick={() => { track("cv_cta_click", { src }); track("cv_job_tailor_click", { job_slug: job }); }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-accent/60 bg-accent-soft px-5 py-3 text-center text-base font-semibold text-accent-strong transition-colors hover:border-accent hover:bg-accent/20"
        >
          <FileCheck2 className="size-5 shrink-0" aria-hidden />
          {t("jobCta.inlineButton")}
        </Link>
        <p className="mt-2 text-sm text-text-muted">{t("jobCta.inlineNote")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-surface-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <FileCheck2 className="mt-0.5 size-5 shrink-0 text-accent-strong" aria-hidden />
        <div>
          <p className="font-semibold text-text">{variant === "job" ? t("jobCta.title") : t("cta.title")}</p>
          <p className="mt-1 text-sm text-text-muted">{variant === "job" ? t("jobCta.body") : t("cta.body")}</p>
        </div>
      </div>
      <Link
        href={`/cv-review?${qs}`}
        onClick={() => { track("cv_cta_click", { src }); if (variant === "job") track("cv_job_tailor_click", { job_slug: job }); }}
        className="shrink-0 rounded-full bg-accent-button px-5 py-3 text-center text-sm font-semibold text-white hover:opacity-90"
      >
        {variant === "job" ? t("jobCta.button") : t("cta.button")}
      </Link>
    </div>
  );
}
