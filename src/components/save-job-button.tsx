"use client";

import { useTranslations } from "next-intl";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { track } from "@/lib/track";

/** Bookmark toggle. `icon` is the round button for cards; `labelled` sits next to the Apply button. */
export function SaveJobButton({ slug, variant = "icon", locale }: { slug: string; variant?: "icon" | "labelled"; locale?: string }) {
  const t = useTranslations("saved");
  const { isSaved, toggle } = useSavedJobs();
  const saved = isSaved(slug);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const nowSaved = toggle(slug);
    track(nowSaved ? "save_job" : "unsave_job", { slug, source: variant === "icon" ? "card" : "job_page", locale });
  }

  const icon = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h12v18l-6-4-6 4z" />
    </svg>
  );

  if (variant === "labelled") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-full border border-surface-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-surface-hover ${saved ? "text-accent-strong" : "text-text"}`}
      >
        {icon}
        {saved ? t("saved") : t("save")}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? t("unsaveAria") : t("saveAria")}
      className={`relative z-10 inline-flex size-10 items-center justify-center rounded-full border border-surface-border bg-white/5 transition-colors hover:bg-white/10 ${saved ? "text-accent-strong" : "text-text-muted"}`}
    >
      {icon}
    </button>
  );
}
