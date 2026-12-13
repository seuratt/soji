"use client";

import { useActionState, useEffect, useRef, useSyncExternalStore } from "react";
import { TextArrow } from "@/components/text-arrow";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { subscribeToNewsletter, type SubscribeState } from "@/app/actions/newsletter";
import { isSubscribed, markSubscribed, onSubscribedChange, track, trackSignup } from "@/lib/track";

export type AlertContext =
  | "home"
  | "jobs-list"
  | "job"
  | "job-closed"
  | "article"
  | "pay-index"
  | "calculator"
  | "platform"
  | "country"
  | "leadmagnet";

export type AlertCaptureProps = {
  context: AlertContext;
  /** "card" (default) is a panel, "inline" sits in the flow of an article or list. */
  variant?: "card" | "inline";
  /** Detail stored with the sign-up source, e.g. an article slug: "article:<slug>". */
  source?: string;
  /** Alert preferences saved for a new subscriber; existing preferences are never overwritten. */
  prefill?: { fields?: string[]; country?: string | null; minPay?: number | null };
  /** Values for the placeholders of the copy; anything missing falls back to a generic phrase. */
  vars?: { country?: string; field?: string; category?: string; filters?: string; platform?: string; x?: number | string };
  locale: string;
};

const initialState: SubscribeState = { status: "idle" };

/**
 * One capture form for every entry point of the site. The copy is specific to where the visitor is, the source is stored
 * with the subscriber, and a browser that already subscribed is not asked again.
 */
export function AlertCapture({ context, variant = "card", source, prefill, vars, locale }: AlertCaptureProps) {
  const t = useTranslations("alertCapture");
  const ta = useTranslations("alerts");
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initialState);
  // A browser that already subscribed is not asked again (server snapshot: visible, so there is no hydration mismatch).
  const hidden = useSyncExternalStore(onSubscribedChange, isSubscribed, () => false);
  const rootRef = useRef<HTMLElement>(null);
  const attempted = useRef(false);

  // One view event per mount, when at least half of the block is visible.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || hidden || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          track("alert_capture_view", { context, variant, locale, slug: source });
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [context, variant, locale, source, hidden]);

  useEffect(() => {
    if (state.status !== "success") return;
    markSubscribed();
    trackSignup(state, { source: context, context, variant, locale });
  }, [state, context, variant, locale]);

  if (hidden) return null;

  const d = {
    country: vars?.country ?? t("defaults.country"),
    field: vars?.field ?? t("defaults.field"),
    category: vars?.category ?? t("defaults.category"),
    filters: vars?.filters ?? t("defaults.filters"),
    platform: vars?.platform ?? t("defaults.platform"),
    x: vars?.x ?? "",
  };
  const title = t(`${context}.title`, d);
  const body = t(`${context}.body`, d);
  const button = t(`${context}.button`);

  const inline = variant === "inline";
  const done = state.status === "success";

  return (
    <section
      ref={rootRef}
      data-alert-capture
      aria-label={title}
      className={
        inline
          ? "my-10 border-y border-surface-border py-6"
          : "rounded-2xl border border-surface-border bg-surface p-6 sm:p-8"
      }
    >
      {!inline && (
        <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">
          {t("eyebrow")}
        </span>
      )}
      <h2 className={`font-display font-semibold text-text ${inline ? "text-lg sm:text-xl" : "mt-3 text-xl sm:text-2xl"}`}>{title}</h2>
      <p className="mt-2 text-sm text-text-muted">{body}</p>

      <form
        action={formAction}
        onSubmit={() => {
          if (!attempted.current) {
            attempted.current = true;
            track("newsletter_signup_attempt", { context, locale });
          }
        }}
        className="mt-4 min-h-[3.25rem]"
      >
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="context" value={context} />
        {source && <input type="hidden" name="source" value={source} />}
        {prefill?.fields?.map((f) => <input key={f} type="hidden" name="fields" value={f} />)}
        {prefill?.country && <input type="hidden" name="country" value={prefill.country} />}
        {prefill?.minPay ? <input type="hidden" name="minPay" value={prefill.minPay} /> : null}
        {/* Honeypot: real visitors never see or fill this. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

        {done ? (
          <div className="py-2 text-sm">
            <p className="font-medium text-accent-strong">{context === "leadmagnet" ? t("leadmagnet.success") : state.already ? t("already") : t("success")}</p>
            {state.token && (
              <Link href={`/alerts/${state.token}`} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-text underline hover:text-accent-strong">
                {ta("customizeCta")}
                <TextArrow />
              </Link>
            )}
          </div>
        ) : (
          <div className="flex max-w-xl flex-col gap-2.5 sm:flex-row">
            <input
              type="email"
              name="email"
              required
              aria-label={t("placeholder")}
              placeholder={t("placeholder")}
              className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pending}
              className="shrink-0 rounded-full bg-accent-button px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
            >
              {button}
            </button>
          </div>
        )}
        {!done && (
          <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-xs text-text-muted">
              <input type="checkbox" name="offers" className="mt-px size-3.5 shrink-0 accent-accent" />
              <span>{t("offers")}</span>
            </label>
        )}
        {state.status === "error" && <p role="alert" className="mt-2 text-sm font-medium text-red-500">{t("error")}</p>}
      </form>

      <p className={`mt-3 text-xs text-text-muted ${inline ? "" : "border-t border-surface-border pt-3"}`}>{t("micro")}</p>
    </section>
  );
}
