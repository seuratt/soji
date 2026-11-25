"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { useSavedJobs } from "@/hooks/use-saved-jobs";

const linkCls = "text-sm font-medium text-text-muted hover:text-text";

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

/**
 * `academyLabel` is set only while the Academy is open to the public; `techLabel` only while Tech & Startups is public.
 * Saved roles are a heart with a counter next to the language switcher (an account will be required at the App launch).
 */
export function SiteHeader({ academyLabel, techLabel }: { academyLabel?: string; techLabel?: string }) {
  const t = useTranslations("nav");
  const ts = useTranslations("saved");
  const { saved } = useSavedJobs();
  const [open, setOpen] = useState(false);
  const tools = [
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
        <Link href="/" className="flex items-center">
          <Image
            src="/logos/soji-wordmark-white.png"
            alt="SOJI"
            width={200}
            height={138}
            priority
            className="h-8 w-auto"
          />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <Link href="/jobs" className={linkCls}>{t("jobs")}</Link>
          {techLabel && <Link href="/jobs/tech-startups" className={linkCls}>{techLabel}</Link>}
          <ToolsMenu label={t("tools")} items={tools} />
          <Link href="/blog" className={linkCls}>{t("guides")}</Link>
          <Link href="/cv-review" className={linkCls}>{t("cvReview")}</Link>
          {academyLabel && <Link href="/academy" className={linkCls}>{academyLabel}</Link>}
          <Link href="/about" className={linkCls}>{t("about")}</Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {savedLink()}
          <LanguageSwitcher variant="dark" />
          <Link
            href="/pro"
            className="inline-flex items-center gap-1.5 rounded-full bg-accent-button px-4 py-2 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:opacity-90"
          >
            <span aria-hidden>✨</span>
            {t("proButton")}
          </Link>
        </div>

        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-line text-text md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
        >
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
            <path d="M0 1h16M0 6h16M0 11h16" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </Container>

      {open && (
        <div className="border-t border-line bg-paper md:hidden">
          <Container className="flex flex-col gap-1 py-4">
            <Link
              href="/jobs"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("jobs")}
            </Link>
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
              href="/cv-review"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("cvReview")}
            </Link>
            {academyLabel && (
              <Link
                href="/academy"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
              >
                {academyLabel}
              </Link>
            )}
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
          </Container>
        </div>
      )}
    </header>
  );
}
