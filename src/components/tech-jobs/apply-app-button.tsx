"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { APP_HINT_COOKIE } from "@/lib/app/hint-cookie-name";
import { track } from "@/lib/track";
import { countApplyAppEvent } from "@/app/actions/apply-via-app";
import type { ApplyViaAppCopy } from "@/lib/apply-via-app-copy";

type Links = { register: string; login: string; panel: string };

/** The App's hint cookie ("this browser has a signed-in App account"): no identity, the App checks the real session. */
const signedInHint = () => typeof document !== "undefined" && document.cookie.split(/;\s*/).some((c) => c === `${APP_HINT_COOKIE}=1`);

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * "Apply" on a Worldwide / Tech & Startups role page while the switch apply_via_app is on (plan phase 2). It never links to the
 * employer: signed out it offers a free App account with the job saved (or sign-in), signed in it opens the job's panel in the
 * App, where the original posting stays one click away. Without JavaScript the button is a plain link to the sign-up.
 * `sticky`: the mobile bar fixed at the bottom, like TechApplyButton.
 */
export function ApplyAppButton({ section, locale, copy, links, sticky = false }: { section: "world" | "tech"; locale: string; copy: ApplyViaAppCopy; links: Links; sticky?: boolean }) {
  const [open, setOpen] = useState<null | { signedIn: boolean }>(null);
  const trigger = useRef<HTMLAnchorElement>(null);

  const close = useCallback(() => {
    setOpen(null);
    trigger.current?.focus();
  }, []);

  const button = (
    <a
      ref={trigger}
      href={links.register}
      aria-haspopup="dialog"
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const signedIn = signedInHint();
        setOpen({ signedIn });
        void countApplyAppEvent(`open-${section}`, locale);
        track("apply_app_open", { section, signed_in: signedIn });
      }}
      className={`block w-full rounded-full bg-accent-button px-5 ${sticky ? "py-3" : "py-3.5"} text-center text-sm font-semibold text-white transition-colors hover:opacity-90`}
    >
      {copy.button}
    </a>
  );
  const dialog = open ? createPortal(<ApplyAppDialog section={section} locale={locale} copy={copy} links={links} signedIn={open.signedIn} onClose={close} />, document.body) : null;

  if (sticky) {
    return (
      <div className="fixed inset-x-0 z-40 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden" style={{ bottom: "var(--cookie-banner-h, 0px)" }}>
        {button}
        {dialog}
      </div>
    );
  }
  return (
    <div>
      {button}
      <p className="mt-2 text-center text-xs text-text-muted">{copy.buttonNote}</p>
      {dialog}
    </div>
  );
}

function ApplyAppDialog({ section, locale, copy, links, signedIn, onClose }: { section: "world" | "tech"; locale: string; copy: ApplyViaAppCopy; links: Links; signedIn: boolean; onClose: () => void }) {
  const titleId = useId();
  const bodyId = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Focus stays inside the dialog (Tab / Shift+Tab wrap around).
  const trap = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !box.current) return;
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const go = (name: "register" | "login" | "panel") => {
    void countApplyAppEvent(`${name}-${section}`, locale);
    track("apply_app_click", { section, via: name });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={trap}
        className="relative w-full max-w-lg rounded-t-3xl border border-line bg-paper-soft p-6 shadow-2xl sm:rounded-3xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full border border-line text-text-muted transition-colors hover:text-text"
        >
          ✕
        </button>
        <p className="text-xs font-semibold uppercase tracking-wide text-accent-strong">SOJI App</p>
        <h2 id={titleId} className="font-display mt-2 pr-10 text-2xl font-semibold leading-tight text-text">
          {signedIn ? copy.inTitle : copy.title}
        </h2>
        <p id={bodyId} className="mt-3 text-sm text-text-muted">
          {signedIn ? copy.inBody : copy.body}
        </p>
        {!signedIn && (
          <ul className="mt-4 space-y-2 text-sm text-text">
            {copy.points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 grid gap-3">
          {signedIn ? (
            <a data-autofocus href={links.panel} onClick={() => go("panel")} className="block rounded-full bg-accent-button px-5 py-3.5 text-center text-sm font-semibold text-white hover:opacity-90">
              {copy.open}
            </a>
          ) : (
            <>
              <a data-autofocus href={links.register} onClick={() => go("register")} className="block rounded-full bg-accent-button px-5 py-3.5 text-center text-sm font-semibold text-white hover:opacity-90">
                {copy.register}
              </a>
              <a href={links.login} onClick={() => go("login")} className="block rounded-full border border-line px-5 py-3 text-center text-sm font-semibold text-text hover:bg-accent-soft">
                {copy.login}
              </a>
            </>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-text-muted">{copy.employer}</p>
      </div>
    </div>
  );
}
