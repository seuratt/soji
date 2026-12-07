"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { WorldNavAccordion, WorldNavMenu } from "./world-nav-menu";
import type { WorldNavData } from "@/lib/world/geo-hub-nav";

const linkCls = "whitespace-nowrap text-sm font-medium text-text-muted hover:text-text";

/** "Free tools" dropdown: Pay Index, Calculator and all tools. Opens on click; Escape or a click outside closes it. */
function ToolsMenu({ label, items }: { label: string; items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)} className={`inline-flex items-center gap-1 ${linkCls}`}>
        {label}<ChevronDown aria-hidden className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="absolute left-1/2 top-full z-50 mt-3 min-w-52 -translate-x-1/2 rounded-xl border border-line bg-paper p-1.5 shadow-lg">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm text-text-muted hover:bg-paper-soft hover:text-text">{i.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type HeaderLaunch = { signup: string; login: string; signupHref: string; loginHref: string };

/**
 * `techLabel` is set only while Tech & Startups is public. The Academy is not in the site menu (Pedro, 2026-11-25: it lives in
 * the App); CV Review sits in the Free tools dropdown.
 * Saved roles are a heart with a counter next to the language switcher (an account will be required at the App launch).
 * `launch` is set only during the public launch of SOJI Pro (app_public_launch + App on): the Pro button becomes the App sign-up,
 * with a "Sign in" link next to it. Without it the header is exactly as before.
 */
export function SiteHeader({ techLabel, worldLabel, launch, worldMenu }: { techLabel?: string; worldLabel?: string; launch?: HeaderLaunch; worldMenu?: WorldNavData }) {
  const t = useTranslations("nav");
  const ts = useTranslations("saved");
  const { saved } = useSavedJobs();
  const [open, setOpen] = useState(false);
  const tools = [
    { href: "/cv-review", label: t("cvReview") },
    { href: "/pay-index", label: t("payIndex") },
    { href: "/freelance-calculator", label: t("calcShort") },
    { href: "/tools", label: t("allTools") },
  ];
  const savedLink = (onClick?: () => void) => (
    <Link href="/saved" onClick={onClick} aria-label={saved.length ? `${ts("nav")} (${saved.length})` : ts("nav")} title={ts("nav")}
      className="relative inline-flex size-9 items-center justify-center rounded-full text-text-muted hover:bg-paper-soft hover:text-text">
      <Heart aria-hidden className="size-[18px]" />
      {saved.length > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-accent-button px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">{saved.length}</span>}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between">
        <Link href="/" className={launch ? "flex shrink-0 items-center" : "flex items-center"}>
          <Image
            src="/logos/soji-wordmark-white.png"
            alt="SOJI"
            width={200}
            height={138}
            priority
            className="h-8 w-auto"
          />
        </Link>

        {/* At launch the bar holds two App links: the desktop menu starts at xl and below it the menu button opens the full list
            (QA 2026-12-07: es/de at 1024px with Worldwide and Tech on squeezed the logo), with slightly tighter gaps so es at 1280px
            keeps ~16px around the nav. Off, the breakpoints and gaps stay as they were. */}
        <nav className={launch ? "hidden items-center gap-5 xl:flex" : "hidden items-center gap-6 lg:flex"}>
          {/* Pedro, 2026-11-27: AI jobs first and highlighted, then jobs worldwide, then Tech & Startups. */}
          <Link href="/jobs" className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-accent-strong transition-colors hover:text-text">
            <span aria-hidden className="size-1.5 rounded-full bg-accent-strong" />
            {t("aiJobs")}
          </Link>
          {/* `worldMenu` only while the world_geo_hubs switch is on (lists built from snapshots in the layout); else the plain link. */}
          {worldLabel && (worldMenu ? <WorldNavMenu label={worldLabel} nav={worldMenu} /> : <Link href="/jobs/worldwide" className={linkCls}>{worldLabel}</Link>)}
          {techLabel && <Link href="/jobs/tech-startups" className={linkCls}>{techLabel}</Link>}
          <ToolsMenu label={t("tools")} items={tools} />
          <Link href="/blog" className={linkCls}>{t("guides")}</Link>
          <Link href="/about" className={linkCls}>{t("about")}</Link>
        </nav>

        <div className={launch ? "hidden items-center gap-2.5 xl:flex" : "hidden items-center gap-3 lg:flex"}>
          {savedLink()}
          <LanguageSwitcher variant="dark" />
          {launch ? (
            <>
              <a href={launch.loginHref} className={linkCls}>{launch.login}</a>
              <a
                href={launch.signupHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent-button px-4 py-2 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:opacity-90"
              >
                <span aria-hidden>✨</span>
                {launch.signup}
              </a>
            </>
          ) : (
            <Link
              href="/pro"
              className="inline-flex items-center gap-1.5 rounded-full bg-accent-button px-4 py-2 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:opacity-90"
            >
              <span aria-hidden>✨</span>
              {t("proButton")}
            </Link>
          )}
        </div>

        <button
          type="button"
          className={`flex size-11 items-center justify-center rounded-full border border-line text-text ${launch ? "xl:hidden" : "lg:hidden"}`}
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
          {...(launch ? { "aria-expanded": open } : {})}
        >
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
            <path d="M0 1h16M0 6h16M0 11h16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </Container>

      {open && (
        <div className={`border-t border-line bg-paper ${launch ? "xl:hidden" : "lg:hidden"}`}>
          <Container className="flex flex-col gap-1 py-4">
            <Link
              href="/jobs"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-semibold text-accent-strong hover:bg-paper-soft"
            >
              <span aria-hidden className="size-1.5 rounded-full bg-accent-strong" />
              {t("aiJobs")}
            </Link>
            {worldLabel && worldMenu && <WorldNavAccordion label={worldLabel} nav={worldMenu} onPick={() => setOpen(false)} />}
            {worldLabel && !worldMenu && (
              <Link href="/jobs/worldwide" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft">
                {worldLabel}
              </Link>
            )}
            {techLabel && (
              <Link href="/jobs/tech-startups" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft">
                {techLabel}
              </Link>
            )}
            <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-text-muted">{t("tools")}</p>
            {tools.map((i) => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 pl-6 text-base font-medium text-text hover:bg-paper-soft">
                {i.label}
              </Link>
            ))}
            <Link
              href="/blog"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("guides")}
            </Link>
            <Link
              href="/about"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("about")}
            </Link>
            <Link
              href="/saved"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {ts("nav")}
              {saved.length > 0 && (
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold leading-none text-accent-strong">{saved.length}</span>
              )}
            </Link>
            {launch ? (
              <div className="mt-2 flex flex-col gap-3 px-3">
                <LanguageSwitcher variant="dark" />
                <div className="flex flex-col gap-2">
                  <a
                    href={launch.signupHref}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent-button px-4 py-2 text-sm font-semibold text-white"
                  >
                    <span aria-hidden>✨</span>
                    {launch.signup}
                  </a>
                  <a
                    href={launch.loginHref}
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 py-2 text-sm font-medium text-text hover:bg-paper-soft"
                  >
                    {launch.login}
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between px-3">
                <LanguageSwitcher variant="dark" />
                <Link
                  href="/pro"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent-button px-4 py-2 text-sm font-semibold text-white"
                >
                  <span aria-hidden>✨</span>
                  {t("proButton")}
                </Link>
              </div>
            )}
          </Container>
        </div>
      )}
    </header>
  );
}
