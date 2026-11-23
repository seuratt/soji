"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { useSavedJobs } from "@/hooks/use-saved-jobs";

/** `academyLabel` is set only while the Academy is open to the public; then it gets a link in the menu. */
export function SiteHeader({ academyLabel }: { academyLabel?: string }) {
  const t = useTranslations("nav");
  const ts = useTranslations("saved");
  const { saved } = useSavedJobs();
  const [open, setOpen] = useState(false);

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

        <nav className="hidden items-center gap-8 md:flex">
          <Link href="/jobs" className="text-sm font-medium text-text-muted hover:text-text">
            {t("jobs")}
          </Link>
          <Link href="/pay-index" className="text-sm font-medium text-text-muted hover:text-text">
            {t("payIndex")}
          </Link>
          <Link href="/freelance-calculator" className="text-sm font-medium text-text-muted hover:text-text">
            {t("calcShort")}
          </Link>
          <Link href="/blog" className="text-sm font-medium text-text-muted hover:text-text">
            {t("guides")}
          </Link>
          <Link href="/cv-review" className="text-sm font-medium text-text-muted hover:text-text">
            {t("cvReview")}
          </Link>
          {academyLabel && (
            <Link href="/academy" className="text-sm font-medium text-text-muted hover:text-text">
              {academyLabel}
            </Link>
          )}
          <Link href="/about" className="text-sm font-medium text-text-muted hover:text-text">
            {t("about")}
          </Link>
          <Link href="/saved" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text">
            {ts("nav")}
            {saved.length > 0 && (
              <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold leading-none text-accent-strong">{saved.length}</span>
            )}
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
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
            <Link
              href="/pay-index"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("payIndex")}
            </Link>
            <Link
              href="/freelance-calculator"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-base font-medium text-text hover:bg-paper-soft"
            >
              {t("calcShort")}
            </Link>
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
