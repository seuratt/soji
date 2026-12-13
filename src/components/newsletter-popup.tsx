"use client";

import { useActionState, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { TextArrow } from "@/components/text-arrow";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { subscribeToNewsletter, type SubscribeState } from "@/app/actions/newsletter";
import { getCookieConsent } from "@/lib/cookie-consent";
import { markSubscribed, track, trackSignup } from "@/lib/track";
import { PopupShell } from "@/components/popup-shell";
import { CvPopupBody } from "@/components/cv-popup-body";
import { AcademyPopupBody } from "@/components/academy/academy-popup-body";
import { useVariant } from "@/hooks/use-variant";

const STORAGE_KEY = "soji-newsletter-popup";
const CV_STORAGE_KEY = "soji-cv-popup";
const ACADEMY_STORAGE_KEY = "soji-academy-popup";
const ACADEMY_SNOOZE_DAYS = 7;
const SESSION_KEY = "soji-newsletter-popup-seen";
const APPLIED_KEY = "soji-apply-clicked";
/** Onda 1 (Pedro 2026-12-08): only after 45 seconds or 60% of the page, never on /pro or the sign-up page. */
const SHOW_AFTER_MS = 45_000;
const SHOW_AT_DEPTH = 0.6;
const SNOOZE_DAYS = 14;
const initialState: SubscribeState = { status: "idle" };

type Stored = { state: "dismissed" | "subscribed" | "submitted"; at: number };

function readStored(key = STORAGE_KEY): Stored | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function writeStored(state: Stored["state"], key = STORAGE_KEY) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ state, at: Date.now() }));
  } catch {
    /* storage unavailable: the popup may show again, which is acceptable */
  }
}

/** Never interrupt the application flow or the unsubscribe pages. */
const HIDDEN_ON = ["/apply", "/done", "/stop", "/cv-review"];

/** No popup here: the application flow, unsubscribe pages, /pro (and its sub-pages) and any sign-up page. */
export function isPopupBlocked(pathname: string) {
  return HIDDEN_ON.some((p) => pathname.includes(p)) || /^(?:\/[a-z]{2})?\/pro(?:\/|$)/.test(pathname) || /\/(register|signup)(?:\/|$)/.test(pathname);
}

/** Pages where the CV check fits better than the newsletter: an open role, a "legit / pay / alternatives" article, a platform page. */
function isCvContext(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const i = ["pt", "es", "fr", "de", "it", "hi"].includes(parts[0]) ? 1 : 0;
  const [section, slug, third] = [parts[i], parts[i + 1], parts[i + 2]];
  if (section === "platforms") return true;
  if (section === "jobs") return !!slug && !["new", "pay", "country", "company", "category", "role"].includes(slug) && !third;
  if (section === "blog") return !!slug && slug !== "category" && /legit|scam|review|pay|alternativ|apply|resume|cv/.test(slug);
  return false;
}

/** The Academy fits a blog article about AI work that the CV popup does not already claim. Never on a CV, job or platform page. */
function isAcademyContext(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const i = ["pt", "es", "fr", "de", "it", "hi"].includes(parts[0]) ? 1 : 0;
  const [section, slug, third] = [parts[i], parts[i + 1], parts[i + 2]];
  return section === "blog" && !!slug && slug !== "category" && !third && !isCvContext(pathname);
}

export function NewsletterPopup({ cvEnabled = false, academyEnabled = false }: { cvEnabled?: boolean; academyEnabled?: boolean }) {
  const t = useTranslations("popup");
  const ta = useTranslations("alerts");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initialState);
  // /pro has its own e-mail form (founder waitlist): no second e-mail popup on top of it.
  const blocked = isPopupBlocked(pathname);
  // Experiment: on CV-friendly pages, "cv" (control) or "newsletter". One popup slot, never both.
  const variant = useVariant("e7-popup-kind", ["cv", "newsletter"]);
  const applied = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return !!window.sessionStorage.getItem(APPLIED_KEY);
      } catch {
        return false;
      }
    },
    () => false,
  );
  const cvKind = cvEnabled && variant === "cv" && (applied || isCvContext(pathname));
  // One popup slot per visit: the CV check where it fits, the Academy in an AI-work article, the newsletter everywhere else.
  const kind: "cv" | "academy" | "newsletter" = cvKind ? "cv" : academyEnabled && !applied && isAcademyContext(pathname) ? "academy" : "newsletter";
  const storageKey = kind === "cv" ? CV_STORAGE_KEY : kind === "academy" ? ACADEMY_STORAGE_KEY : STORAGE_KEY;
  const snoozeDays = kind === "academy" ? ACADEMY_SNOOZE_DAYS : SNOOZE_DAYS;
  const cvSrc = (pathname.split("/").filter(Boolean).slice(-2).join(":") || "home").toLowerCase().replace(/[^a-z0-9:_-]/g, "").slice(0, 60);

  const close = useCallback(() => {
    setOpen(false);
    writeStored("dismissed", storageKey);
    if (kind === "cv") track("cv_popup_dismiss", { src: cvSrc });
    if (kind === "academy") track("academy_popup_dismiss", { src: cvSrc });
  }, [storageKey, kind, cvSrc]);

  // Decide whether to show: not subscribed, not snoozed, once per session, after the cookie choice.
  useEffect(() => {
    if (blocked) return;
    const stored = readStored(storageKey);
    if (stored?.state === "subscribed" || stored?.state === "submitted") return;
    if (stored?.state === "dismissed" && Date.now() - stored.at < snoozeDays * 86_400_000) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      // After "Apply" the newsletter stays quiet; the CV check is the one that fits that moment.
      if (kind === "newsletter" && window.sessionStorage.getItem(APPLIED_KEY)) return;
    } catch {
      /* ignore */
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      try {
        // The SOJI Pro popup on "Apply" (2026-11-26) takes this visit's popup slot, even on the page it opened on.
        if (window.sessionStorage.getItem(SESSION_KEY)) return;
        if (kind === "newsletter" && window.sessionStorage.getItem(APPLIED_KEY)) return;
        window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        /* ignore */
      }
      setOpen(true);
      if (kind === "cv") track("cv_popup_view", { src: cvSrc });
      if (kind === "academy") track("academy_popup_view", { src: cvSrc });
    };
    const schedule = (ms: number) => {
      timer = setTimeout(() => {
        // If the cookie banner is still waiting for an answer, wait for it instead of stacking popups.
        if (getCookieConsent()) show();
        else window.addEventListener("soji-cookie-consent-changed", () => schedule(4000), { once: true });
      }, ms);
    };
    schedule(SHOW_AFTER_MS);

    // The only earlier trigger: the visitor has read 60% of the page (no exit intent, no scroll-up trigger since Onda 1).
    let shown = false;
    const fire = () => {
      if (shown) return;
      shown = true;
      clearTimeout(timer);
      if (getCookieConsent()) show();
      else window.addEventListener("soji-cookie-consent-changed", show, { once: true });
    };
    const depth = () => (window.scrollY + window.innerHeight) / Math.max(1, document.documentElement.scrollHeight);
    const onScroll = () => {
      if (depth() >= SHOW_AT_DEPTH) fire();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [blocked, kind, storageKey, cvSrc, snoozeDays]);

  // The announcement bar can open the signup directly, even inside the snooze window.
  useEffect(() => {
    if (blocked) return;
    const openNow = () => setOpen(true);
    window.addEventListener("soji-open-newsletter", openNow);
    return () => window.removeEventListener("soji-open-newsletter", openNow);
  }, [blocked]);

  useEffect(() => {
    if (state.status === "success") {
      writeStored("subscribed");
      markSubscribed();
      trackSignup(state, { source: "popup", context: "popup", locale });
    }
  }, [state, locale]);

  if (!open || blocked) return null;

  const onCvClose = (submitted: boolean) => {
    setOpen(false);
    writeStored(submitted ? "submitted" : "dismissed", CV_STORAGE_KEY);
    if (!submitted) track("cv_popup_dismiss", { src: cvSrc });
  };

  const onAcademyClose = (clicked: boolean) => {
    setOpen(false);
    writeStored(clicked ? "submitted" : "dismissed", ACADEMY_STORAGE_KEY);
    if (!clicked) track("academy_popup_dismiss", { src: cvSrc });
  };

  return (
    <PopupShell titleId={kind === "cv" ? "cv-popup-title" : kind === "academy" ? "academy-popup-title" : "nl-popup-title"} closeLabel={t("close")} onClose={close}>
      {kind === "cv" ? (
        <CvPopupBody src={cvSrc} onClose={onCvClose} />
      ) : kind === "academy" ? (
        <AcademyPopupBody locale={locale} src={cvSrc} onClose={onAcademyClose} />
      ) : (
        <>
        {state.status === "success" ? (
          <div className="py-4 text-center">
            <h2 id="nl-popup-title" className="font-display text-2xl font-semibold text-text">
              {t("successTitle")}
            </h2>
            <p className="mt-3 text-text-muted">{t("successBody")}</p>
            {state.token && (
              <Link
                href={`/alerts/${state.token}`}
                onClick={() => setOpen(false)}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong underline hover:text-text"
              >
                {ta("customizeCta")}
                <TextArrow />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-6 rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              {t("close")}
            </button>
          </div>
        ) : (
          <form action={formAction}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="context" value="popup" />
            <input type="hidden" name="source" value={pathname.split("/").filter(Boolean).pop() ?? ""} />
            {/* honeypot: real visitors never fill this */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="absolute left-[-9999px] h-0 w-0 opacity-0"
            />
            <h2 id="nl-popup-title" className="font-display pr-8 text-2xl font-semibold leading-tight text-text sm:text-3xl">
              {t("title")}
            </h2>
            <p className="mt-3 text-text-muted">{t("subtitle")}</p>

            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder={t("placeholder")}
              className="mt-6 w-full rounded-xl border border-line bg-white/[0.04] px-4 py-3.5 text-base text-text placeholder:text-text-muted focus:border-accent/70 focus:outline-none"
            />
            {state.status === "error" && (
              <p role="alert" className="mt-2 text-sm text-red-400">
                {t("error")}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="mt-4 w-full rounded-xl bg-accent-button px-5 py-3.5 text-base font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
            >
              {t("button")}
            </button>
            <p className="mt-4 text-xs leading-relaxed text-text-muted">
              {t("note")} {t("consent")}{" "}
              <Link href="/privacy" className="underline hover:text-text">
                {t("privacy")}
              </Link>
            </p>
          </form>
        )}
        </>
      )}
    </PopupShell>
  );
}
