"use client";

import { useCallback, useEffect, useState } from "react";
import { TextArrow } from "@/components/text-arrow";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";

export type BarItem = {
  id: string;
  kind: "fresh" | "latest" | "top" | "index" | "verified" | "newsletter" | "cv" | "academy" | "app";
  text: string;
  cta: string;
  badge: string;
  /** Internal path, or null when the item opens the newsletter popup instead of navigating. */
  href: string | null;
  /** The href already carries its language (App links: EN/PT/ES only), so it is a plain link, not a localised one. */
  plain?: true;
};

const ROTATE_MS = 6000;
const DISMISS_KEY = "soji-announcement-dismissed";
const SUBSCRIBED_KEY = "soji-newsletter-popup";

export const OPEN_NEWSLETTER_EVENT = "soji-open-newsletter";

export function AnnouncementBar({ items }: { items: BarItem[] }) {
  const t = useTranslations("announce");
  const [list, setList] = useState(items);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const onCvPage = /\/cv-review(\/|$)/.test(usePathname() ?? "");

  // Per-visitor conveniences: a closed bar stays closed for the session; subscribers do not see the signup item.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
      if (window.sessionStorage.getItem(DISMISS_KEY)) setDismissed(true);
      const raw = window.localStorage.getItem(SUBSCRIBED_KEY);
      if (raw && (JSON.parse(raw) as { state?: string }).state === "subscribed") {
        setList(items.filter((i) => i.kind !== "newsletter"));
      }
    } catch {
      /* storage unavailable: show everything */
    }
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [items]);

  const count = list.length;
  const advance = useCallback(() => setIndex((i) => (i + 1) % Math.max(count, 1)), [count]);

  if (dismissed || count === 0 || onCvPage) return null;
  const item = list[Math.min(index, count - 1)];

  const onClick = () => track("announcement_click", { kind: item.kind });
  const body = (
    <>
      <span className="shrink-0 rounded-full bg-accent-button px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
        {item.badge}
      </span>
      <span className="min-w-0 truncate font-medium text-text">{item.text}</span>
      <span className="hidden shrink-0 items-center gap-1.5 font-semibold text-accent-strong sm:inline-flex">
        {item.cta}
        <TextArrow />
      </span>
    </>
  );
  const linkClass = "flex min-w-0 items-center justify-center gap-3 rounded-md py-2.5 text-[13px] hover:[&_span:last-child]:underline";

  return (
    <div
      role="region"
      aria-label={t("label")}
      className="relative z-50 border-b border-line bg-accent-soft"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 sm:px-6 lg:px-8">
        <div className="hidden w-12 sm:block" aria-hidden="true" />
        <div className="min-w-0 flex-1" aria-live={paused ? "polite" : "off"}>
          {/* key remounts the row so the entrance animation replays for each announcement */}
          <div key={item.id} className="announce-in">
            {item.href && item.plain ? (
              <a href={item.href} onClick={onClick} className={linkClass}>
                {body}
              </a>
            ) : item.href ? (
              <Link href={item.href} onClick={onClick} className={linkClass}>
                {body}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClick();
                  window.dispatchEvent(new Event(OPEN_NEWSLETTER_EVENT));
                }}
                className={`${linkClass} w-full`}
              >
                {body}
              </button>
            )}
          </div>
        </div>

        <div className="flex w-12 items-center justify-end gap-2">
          {count > 1 && (
            <div className="hidden items-center gap-1 sm:flex">
              {list.map((it, n) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setIndex(n)}
                  aria-label={t("goTo", { n: n + 1 })}
                  aria-current={n === index}
                  className={`h-1.5 rounded-full transition-all ${n === index ? "w-4 bg-accent" : "w-1.5 bg-text-muted/40 hover:bg-text-muted"}`}
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              try {
                window.sessionStorage.setItem(DISMISS_KEY, "1");
              } catch {
                /* ignore */
              }
            }}
            aria-label={t("close")}
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:text-text"
          >
            ✕
          </button>
        </div>
      </div>

      {count > 1 && !reduced && (
        <span
          key={item.id}
          aria-hidden="true"
          // The hairline is the timer: when it fills, the next announcement shows (and pausing freezes it).
          onAnimationEnd={advance}
          className="announce-progress absolute bottom-0 left-0 h-px bg-accent/60"
          style={{ animationDuration: `${ROTATE_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
        />
      )}
    </div>
  );
}
