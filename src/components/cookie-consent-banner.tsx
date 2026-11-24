"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getCookieConsent, setCookieConsent } from "@/lib/cookie-consent";

export function CookieConsentBanner() {
  const t = useTranslations("cookies");
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
    if (!getCookieConsent()) setVisible(true);
  }, []);

  // Other fixed bars (apply bar) sit above the banner using this height.
  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!visible || !el) {
      root.style.setProperty("--cookie-banner-h", "0px");
      return;
    }
    const sync = () => root.style.setProperty("--cookie-banner-h", `${el.offsetHeight}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.setProperty("--cookie-banner-h", "0px");
    };
  }, [visible, customizing]);

  function acceptAll() {
    setCookieConsent(true);
    setVisible(false);
  }

  function rejectAll() {
    setCookieConsent(false);
    setVisible(false);
  }

  function savePreferences() {
    setCookieConsent(analytics);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div ref={ref} className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="max-w-2xl">
            <p className="hidden text-sm font-semibold text-text sm:block">{t("title")}</p>
            <p className="text-xs leading-snug text-text-muted sm:mt-1 sm:text-sm">
              <span className="sm:hidden">{t("shortText")}</span>
              <span className="hidden sm:inline">{t("description")}</span>{" "}
              <Link href="/privacy" className="font-medium text-accent-strong hover:underline">
                {t("noticeLink")}
              </Link>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5 sm:flex-wrap">
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className="order-last whitespace-nowrap px-1 text-xs font-medium text-text-muted underline hover:text-text sm:order-none sm:rounded-full sm:border sm:border-surface-border sm:px-4 sm:py-2 sm:text-sm sm:font-semibold sm:text-text sm:no-underline sm:hover:bg-surface-hover"
            >
              {t("customize")}
            </button>
            <button
              type="button"
              onClick={rejectAll}
              className="flex-1 whitespace-nowrap rounded-full border border-surface-border px-3 py-2 text-[13px] sm:px-4 sm:text-sm font-semibold text-text transition-colors hover:bg-surface-hover sm:flex-none"
            >
              {t("rejectAll")}
            </button>
            <button
              type="button"
              onClick={acceptAll}
              className="flex-1 whitespace-nowrap rounded-full border border-surface-border px-3 py-2 text-[13px] sm:px-4 sm:text-sm font-semibold text-text transition-colors hover:bg-surface-hover sm:flex-none"
            >
              {t("acceptAll")}
            </button>
          </div>
        </div>

        {customizing && (
          <div className="mt-5 space-y-3 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-surface-border bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-text">{t("necessaryLabel")}</p>
                <p className="text-xs text-text-muted">{t("necessaryDesc")}</p>
              </div>
              <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-text-muted">
                {t("alwaysOn")}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-surface-border bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-text">{t("analyticsLabel")}</p>
                <p className="text-xs text-text-muted">{t("analyticsDesc")}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={analytics}
                onClick={() => setAnalytics((v) => !v)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  analytics ? "bg-accent" : "bg-white/15"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    analytics ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={savePreferences}
              className="rounded-full bg-accent-button px-4 py-2 text-sm font-semibold text-white transition-colors hover:opacity-90"
            >
              {t("savePreferences")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
