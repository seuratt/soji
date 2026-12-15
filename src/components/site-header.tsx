"use client";

import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import Image from "next/image";
import { Calculator, ChartColumn, ChevronDown, FileCheck, Globe, Heart, LayoutGrid, Rocket, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import type { WorldNavData } from "@/lib/world/geo-hub-nav";
import { WorldNavAccordion, WorldNavFlyoutItem } from "./world-nav-menu";

const linkCls = "whitespace-nowrap text-sm font-medium text-text-muted hover:text-text";
/** Active entry (Pedro, 2026-12-15): the purple dot style, now following the current page instead of sitting on the first item. */
const activeCls = "inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-accent-strong transition-colors hover:text-text";
const dot = <span aria-hidden className="size-1.5 rounded-full bg-accent-strong" />;

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>;
/** `world`: the geo hubs (countries, cities) shown as a submenu of this item. */
export type NavItem = { href: string; label: string; icon: Icon; world?: WorldNavData };

/** True when `path` (locale already stripped by next-intl's usePathname) is `base` or a page under it. */
export const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/**
 * Which header entry is active for a path (locale-free). Home only on the exact home page; "jobs" for /jobs*, which covers
 * /jobs/worldwide* and /jobs/tech-startups*; "tools" for /tools* and the pages listed in the Free tools menu; null elsewhere.
 */
export function activeSection(path: string, toolHrefs: string[] = []): "home" | "pro" | "jobs" | "tools" | "blog" | "about" | null {
  if (path === "/" || path === "") return "home";
  if (under(path, "/pro")) return "pro";
  if (under(path, "/jobs")) return "jobs";
  if (under(path, "/tools") || toolHrefs.some((h) => under(path, h))) return "tools";
  if (under(path, "/blog")) return "blog";
  if (under(path, "/about")) return "about";
  return null;
}

/** The item of a menu that matches the path, the most specific href first (so /jobs/worldwide does not also mark /jobs). */
export function activeItem(path: string, hrefs: string[]): string | undefined {
  return [...hrefs].sort((a, b) => b.length - a.length).find((h) => under(path, h));
}

/**
 * Header dropdown ("Jobs", "Free tools"): opens on click; Escape closes it and returns focus to the button, a click outside or
 * focus leaving the menu (Tab) closes it. The list stays in the HTML while closed (`hidden`), so its links are always crawlable.
 */
function NavMenu({ label, items, active, current }: { label: string; items: NavItem[]; active: boolean; current?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // defaultPrevented: Escape already handled by the worldwide flyout, which closes only itself.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={ref} className="relative" onBlur={(e) => { if (open && !ref.current?.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <button ref={button} type="button" aria-expanded={open} aria-haspopup="true" aria-controls={listId} onClick={() => setOpen((v) => !v)}
        className={active ? activeCls : `inline-flex items-center gap-1 ${linkCls}`}>
        {active && dot}
        {label}<ChevronDown aria-hidden className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <ul id={listId} hidden={!open} className="absolute left-1/2 top-full z-50 mt-3 min-w-56 -translate-x-1/2 rounded-xl border border-line bg-paper p-1.5 shadow-lg">
        {items.map((i) => {
          const on = i.href === current;
          if (i.world) return (
            <li key={i.href}>
              <WorldNavFlyoutItem key={String(open)} label={i.label} nav={i.world} icon={i.icon} current={on} onPick={() => setOpen(false)} />
            </li>
          );
          return (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setOpen(false)} {...(on ? { "aria-current": "page" as const } : {})}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-paper-soft ${on ? "font-semibold text-accent-strong" : "text-text-muted hover:text-text"}`}>
                <i.icon aria-hidden strokeWidth={1.75} className={`size-4 flex-none ${on ? "" : "opacity-80"}`} />
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type HeaderLaunch = { signup: string; login: string; signupHref: string; loginHref: string };

/**
 * `techLabel` is set only while Tech & Startups is public. The Academy is not in the site menu (Pedro, 2026-11-25: it lives in
 * the App); CV Review sits in the Free tools dropdown.
 * Menu order (Pedro, 2026-12-15): Home, SOJI Pro, Jobs ▾ (AI jobs, Jobs worldwide, Tech & Startups), Free tools ▾, Blog, About.
 * Each dropdown item has a line icon; the active entry follows the current page (activeSection), with aria-current="page".
 * `worldMenu` (geo hubs, only while the world_geo_hubs switch is on): Jobs worldwide gets a submenu with the top countries and
 * cities (Pedro, 2026-12-15): a flyout to the side on desktop, a nested accordion in the mobile Jobs group. Without it, a plain item.
 * Saved roles are a heart with a counter next to the language switcher (an account will be required at the App launch).
 * `launch` is set only during the public launch of SOJI Pro (app_public_launch + App on): the Pro button becomes the App sign-up,
 * with a "Sign in" link next to it. Without it the header is exactly as before.
 */
export function SiteHeader({ techLabel, worldLabel, launch, worldMenu }: { techLabel?: string; worldLabel?: string; launch?: HeaderLaunch; worldMenu?: WorldNavData }) {
  const t = useTranslations("nav");
  const ts = useTranslations("saved");
  const { saved } = useSavedJobs();
  const [open, setOpen] = useState(false);
  const path = usePathname() ?? "/";
  const jobs: NavItem[] = [
    { href: "/jobs", label: t("aiJobs"), icon: Sparkles },
    ...(worldLabel ? [{ href: "/jobs/worldwide", label: worldLabel, icon: Globe, ...(worldMenu ? { world: worldMenu } : {}) }] : []),
    ...(techLabel ? [{ href: "/jobs/tech-startups", label: techLabel, icon: Rocket }] : []),
  ];
  const tools: NavItem[] = [
    { href: "/cv-review", label: t("cvReview"), icon: FileCheck },
    { href: "/pay-index", label: t("payIndex"), icon: ChartColumn },
    { href: "/freelance-calculator", label: t("calcShort"), icon: Calculator },
    { href: "/tools", label: t("allTools"), icon: LayoutGrid },
  ];
  const section = activeSection(path, tools.map((i) => i.href));
  const currentJob = section === "jobs" ? activeItem(path, jobs.map((i) => i.href)) : undefined;
  const currentTool = section === "tools" ? activeItem(path, tools.map((i) => i.href)) : undefined;
  const cur = (on: boolean) => (on ? { "aria-current": "page" as const } : {});
  const topLink = (href: string, label: string, on: boolean) => (
    <Link href={href} {...cur(on)} className={on ? activeCls : linkCls}>{on && dot}{label}</Link>
  );
  const mobileCls = (on: boolean, extra = "") =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-base hover:bg-paper-soft ${extra} ${on ? "font-semibold text-accent-strong" : "font-medium text-text"}`;
  const mobileLink = (href: string, label: string, on: boolean) => (
    <Link href={href} onClick={() => setOpen(false)} {...cur(on)} className={mobileCls(on)}>
      {on && dot}{label}
    </Link>
  );
  const mobileGroup = (label: string, items: NavItem[], on: boolean, current?: string) => (
    <>
      <p className={`flex items-center gap-1.5 px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide ${on ? "text-accent-strong" : "text-text-muted"}`}>{on && dot}{label}</p>
      {items.map((i) => i.world ? (
        <WorldNavAccordion key={i.href} label={i.label} nav={i.world} icon={i.icon} current={i.href === current} onPick={() => setOpen(false)}
          className={mobileCls(i.href === current, "pl-6")} />
      ) : (
        <Link key={i.href} href={i.href} onClick={() => setOpen(false)} {...cur(i.href === current)} className={mobileCls(i.href === current, "pl-6")}>
          <i.icon aria-hidden strokeWidth={1.75} className="size-4 flex-none opacity-80" />
          {i.label}
        </Link>
      ))}
    </>
  );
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
          {topLink("/", t("home"), section === "home")}
          {topLink("/pro", t("pro"), section === "pro")}
          <NavMenu label={t("jobs")} items={jobs} active={section === "jobs"} current={currentJob} />
          <NavMenu label={t("tools")} items={tools} active={section === "tools"} current={currentTool} />
          {topLink("/blog", t("guides"), section === "blog")}
          {topLink("/about", t("about"), section === "about")}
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
            {mobileLink("/", t("home"), section === "home")}
            {mobileLink("/pro", t("pro"), section === "pro")}
            {mobileGroup(t("jobs"), jobs, section === "jobs", currentJob)}
            {mobileGroup(t("tools"), tools, section === "tools", currentTool)}
            <div className="mt-2 border-t border-line pt-2">
              {mobileLink("/blog", t("guides"), section === "blog")}
              {mobileLink("/about", t("about"), section === "about")}
            </div>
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
