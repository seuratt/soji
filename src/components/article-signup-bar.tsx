"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { subscribeToNewsletter, type SubscribeState } from "@/app/actions/newsletter";
import { getCookieConsent } from "@/lib/cookie-consent";
import { isSubscribed, markSubscribed, onSubscribedChange, track, trackSignup } from "@/lib/track";

const SESSION_KEY = "soji-article-bar-seen";
const DISMISS_KEY = "soji-article-bar-dismissed";
const DISMISS_DAYS = 7;
const initial: SubscribeState = { status: "idle" };

/**
 * Mobile-only sign-up bar for articles. Appears once per session after 40 % of the article, and only when it would
 * not collide with anything else: not before the cookie choice, not over the popup, not next to an inline sign-up.
 */
export function ArticleSignupBar({ slug, locale }: { slug: string; locale: string }) {
  const t = useTranslations("articleBar");
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initial);
  const subscribed = useSyncExternalStore(onSubscribedChange, isSubscribed, () => true);
  const [armed, setArmed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [closed, setClosed] = useState(false);
  const viewed = useRef(false);

  // Arm after 40 % scroll, unless dismissed recently or already shown this session.
  useEffect(() => {
    if (subscribed) return;
    try {
      const d = Number(window.localStorage.getItem(DISMISS_KEY));
      if (d && Date.now() - d < DISMISS_DAYS * 86_400_000) return;
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
    } catch {
      /* storage unavailable: show it, it can still be closed */
    }
    const onScroll = () => {
      const depth = (window.scrollY + window.innerHeight) / Math.max(1, document.documentElement.scrollHeight);
      if (depth >= 0.4) {
        setArmed(true);
        window.removeEventListener("scroll", onScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [subscribed]);

  // Yield to the cookie banner, the popup and any inline sign-up on screen.
  useEffect(() => {
    if (!armed) return;
    const check = () => {
      const cookieOpen = !getCookieConsent();
      const popupOpen = !!document.getElementById("nl-popup-title");
      setBlocked(cookieOpen || popupOpen || inlineVisible);
    };
    let inlineVisible = false;
    const io = new IntersectionObserver((entries) => {
      inlineVisible = entries.some((e) => e.isIntersecting) || (inlineVisible && !entries.length);
      check();
    });
    document.querySelectorAll("[data-alert-capture]").forEach((el) => io.observe(el));
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("soji-cookie-consent-changed", check);
    check();
    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("soji-cookie-consent-changed", check);
    };
  }, [armed]);

  const show = armed && !blocked && !closed && !subscribed && state.status !== "success";

  useEffect(() => {
    if (!show || viewed.current) return;
    viewed.current = true;
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
    track("article_bar_view", { slug, locale });
  }, [show, slug, locale]);

  useEffect(() => {
    if (state.status !== "success") return;
    markSubscribed();
    trackSignup(state, { source: "article-bar", context: "article-bar", locale });
  }, [state, locale]);

  if (!show) return null;

  function close() {
    setClosed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className="fixed inset-x-0 z-40 border-t border-line bg-surface/95 px-4 pt-2.5 backdrop-blur-md sm:hidden"
      style={{ bottom: "var(--cookie-banner-h, 0px)", paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
    >
      <form action={formAction} className="flex items-center gap-2">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="context" value="article-bar" />
        <input type="hidden" name="source" value={slug} />
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          aria-label={t("placeholder")}
          placeholder={t("placeholder")}
          className="h-10 min-w-0 flex-1 rounded-full border border-line bg-white/[0.04] px-4 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none"
        />
        <button type="submit" disabled={pending} className="h-10 shrink-0 rounded-full bg-accent-button px-4 text-sm font-semibold text-white disabled:opacity-60">
          {t("button")}
        </button>
        <button type="button" onClick={close} aria-label={t("close")} className="flex size-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text">
          ✕
        </button>
      </form>
      {state.status === "error" && (
        <p role="alert" className="pt-1.5 text-xs font-medium text-red-500">
          {t("error")}
        </p>
      )}
      <p className="pt-1.5 text-[11px] leading-tight text-text-muted">{t("note")}</p>
    </div>
  );
}
