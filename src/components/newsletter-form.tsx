"use client";

import { useActionState, useEffect, useRef } from "react";
import { TextArrow } from "@/components/text-arrow";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { subscribeToNewsletter, type SubscribeState } from "@/app/actions/newsletter";
import { markSubscribed, track, trackSignup } from "@/lib/track";

const initialState: SubscribeState = { status: "idle" };

export function NewsletterForm({
  placeholder,
  button,
  successMessage,
  locale,
  source = "form",
  detail,
}: {
  placeholder: string;
  button: string;
  successMessage: string;
  locale: string;
  source?: string;
  /** Extra detail stored with the sign-up source (e.g. the job slug): "job:<detail>". */
  detail?: string;
}) {
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initialState);
  const ta = useTranslations("alerts");
  const tc = useTranslations("alertCapture");

  // "form" is the home page block, "job_page" the alert box on a job.
  const context = source === "form" ? "home" : source === "job_page" ? "job" : source;
  const attempted = useRef(false);

  useEffect(() => {
    if (state.status !== "success") return;
    markSubscribed();
    trackSignup(state, { source, context, locale });
  }, [state, locale, source, context]);

  return (
    <form
      action={formAction}
      onSubmit={() => {
        if (!attempted.current) {
          attempted.current = true;
          track("newsletter_signup_attempt", { context, locale });
        }
      }}
      className={`mt-5 flex max-w-xl flex-col gap-2.5 sm:flex-row sm:flex-wrap ${source === "form" ? "mx-auto mt-8" : ""}`}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="context" value={context} />
      {detail && <input type="hidden" name="source" value={detail} />}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {state.status === "success" ? (
        <div className="w-full py-3.5 text-sm">
          <p className="font-medium text-accent-strong">{state.already ? tc("already") : successMessage}</p>
          {state.token && (
            <Link href={`/alerts/${state.token}`} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-text underline hover:text-accent-strong">
              {ta("customizeCta")}
              <TextArrow />
            </Link>
          )}
        </div>
      ) : (
        <>
          <input
            type="email"
            name="email"
            required
            placeholder={placeholder}
            className="w-full min-w-0 rounded-full border border-line bg-white/[0.03] px-5 py-3.5 sm:w-auto sm:flex-1 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-full bg-accent-button px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
          >
            {button}
          </button>
          <label className="flex cursor-pointer items-start gap-2 text-xs text-text-muted sm:basis-full">
            <input type="checkbox" name="offers" className="mt-px size-3.5 shrink-0 accent-accent" />
            <span>{tc("offers")}</span>
          </label>
        </>
      )}
    </form>
  );
}
