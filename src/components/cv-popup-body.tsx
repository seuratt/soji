"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";

export function CvPopupBody({ src, onClose }: { src: string; onClose: (submitted: boolean) => void }) {
  const t = useTranslations("cv");
  return (
    <div>
      <span className="inline-flex rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">{t("popup.badge")}</span>
      <h2 id="cv-popup-title" className="font-display mt-3 pr-8 text-2xl font-semibold leading-tight text-text sm:text-3xl">
        {t("popup.title")}
      </h2>
      <p className="mt-3 text-text-muted">{t("popup.subtitle")}</p>
      <ul className="mt-5 space-y-2 text-sm text-text-muted">
        {(["b1", "b2", "b3"] as const).map((k) => (
          <li key={k} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
            <span>{t(`popup.${k}`)}</span>
          </li>
        ))}
      </ul>
      <Link
        href={`/cv-review?src=${encodeURIComponent(src)}`}
        onClick={() => {
          track("cv_popup_click", { src });
          onClose(true);
        }}
        className="mt-6 block w-full rounded-xl bg-accent-button px-5 py-3.5 text-center text-base font-semibold text-white transition-colors hover:opacity-90"
      >
        {t("popup.button")}
      </Link>
      <button type="button" onClick={() => onClose(false)} className="mt-2 min-h-11 w-full text-center text-sm text-text-muted underline hover:text-text">
        {t("popup.notNow")}
      </button>
      <p className="mt-4 text-xs leading-relaxed text-text-muted">{t("popup.legal")}</p>
    </div>
  );
}
