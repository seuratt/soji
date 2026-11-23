"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { getCookieConsent } from "@/lib/cookie-consent";
import { nextPending, recordAnswer, type Pending } from "@/lib/apply-pending";
import { track } from "@/lib/track";

const WAIT_MS = 10 * 60_000; // give the visitor time to actually apply on the platform
const HIDDEN_ON = ["/apply", "/done", "/stop", "/unsubscribe", "/alerts"];

/**
 * "Did you apply to {role}?" after someone clicked Apply and came back. Anonymous: the answer is counted per role, nothing is
 * tied to a person. Never shown on a role page (its sticky bar owns the bottom edge), over the cookie banner or the popup.
 */
export function ApplyPrompt({ cvEnabled = false }: { cvEnabled?: boolean }) {
  const t = useTranslations("applyPrompt");
  const locale = useLocale();
  const pathname = usePathname();
  const [pending, setPending] = useState<Pending | null>(null);
  const [offerCv, setOfferCv] = useState(false);
  const tc = useTranslations("cv");

  const onRolePage = /^\/jobs\/[^/]+$/.test(pathname) && !/^\/jobs\/(new|search)$/.test(pathname);
  const blocked = HIDDEN_ON.some((p) => pathname.includes(p)) || onRolePage;

  useEffect(() => {
    if (blocked) return;
    const check = () => {
      if (document.visibilityState !== "visible" || !getCookieConsent()) return;
      if (document.getElementById("nl-popup-title") || document.getElementById("cv-popup-title")) return;
      setPending((cur) => cur ?? nextPending(WAIT_MS));
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("soji-cookie-consent-changed", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("soji-cookie-consent-changed", check);
    };
  }, [blocked, pathname]);

  useEffect(() => {
    if (pending) track("apply_prompt_view", { slug: pending.slug, locale });
  }, [pending, locale]);

  if (blocked) return null;
  if (!pending && offerCv) {
    return (
      <div
        role="status"
        className="fixed left-3 right-3 z-40 rounded-2xl border border-surface-border bg-surface/95 p-4 shadow-xl backdrop-blur-md sm:left-auto sm:right-5 sm:max-w-sm"
        style={{ bottom: "calc(var(--cookie-banner-h, 0px) + 0.75rem)" }}
      >
        <p className="text-sm text-text-muted">{tc("cta.body")}</p>
        <div className="mt-3 flex gap-2">
          <Link href="/cv-review?src=applied" onClick={() => { track("cv_cta_click", { src: "applied" }); setOfferCv(false); }} className="rounded-full bg-accent-button px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90">
            {tc("cta.applied")}
          </Link>
          <button type="button" onClick={() => setOfferCv(false)} className="rounded-full border border-surface-border px-3.5 py-1.5 text-xs font-semibold text-text hover:bg-surface-hover">
            {tc("popup.notNow")}
          </button>
        </div>
      </div>
    );
  }
  if (!pending) return null;

  function answer(a: "yes" | "not_yet" | "not_for_me") {
    if (!pending) return;
    recordAnswer(pending.slug, a);
    track("apply_prompt_answer", { slug: pending.slug, answer: a, locale });
    void fetch("/api/applied", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: pending.slug, answer: a, locale }), keepalive: true }).catch(() => {});
    setPending(null);
    if (a === "yes" && cvEnabled) setOfferCv(true);
  }

  const btn = "rounded-full border border-surface-border px-3.5 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover";
  return (
    <div
      role="status"
      className="fixed left-3 right-3 z-40 rounded-2xl border border-surface-border bg-surface/95 p-4 shadow-xl backdrop-blur-md sm:left-auto sm:right-5 sm:max-w-sm"
      style={{ bottom: "calc(var(--cookie-banner-h, 0px) + 0.75rem)" }}
    >
      <p className="text-sm font-semibold text-text">{t("question", { role: pending.title })}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => answer("yes")} className="rounded-full bg-accent-button px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90">
          {t("yes")}
        </button>
        <button type="button" onClick={() => answer("not_yet")} className={btn}>
          {t("notYet")}
        </button>
        <button type="button" onClick={() => answer("not_for_me")} className={btn}>
          {t("notForMe")}
        </button>
      </div>
    </div>
  );
}
