import { Link } from "@/i18n/navigation";
import { logout } from "@/app/actions/academy-auth";
import { LEARN_COPY } from "@/lib/academy/copy-learn";
import { academyLocale } from "@/lib/academy/locale";
import { hasPaid } from "@/lib/academy/access";
import { ArrowLeft } from "lucide-react";
import { AccountMenu } from "./account-menu";

type L = { name: string; email: string; paidAt: Date | null; refundedAt: Date | null } | null;

const initialsOf = (name: string) => (name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?");

/** The Academy's own top bar for the study pages: its name, where you are, who you are signed in as, and the way back to the site. */
export function AcademyTopBar({ learner, locale, appHref }: { learner: L; locale: string; appHref?: string | null }) {
  const c = LEARN_COPY[academyLocale(locale)];
  const paid = hasPaid(learner);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          {appHref && (
            // A plain <a>: the app is outside the site's locale router.
            <a href={appHref} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-medium text-text hover:border-accent/50">
              <ArrowLeft className="size-4" aria-hidden />
              SOJI App
            </a>
          )}
          <Link href={learner ? "/academy/me" : "/academy"} className="flex min-h-11 items-center gap-2 font-display text-lg font-semibold text-text focus-visible:outline-2 focus-visible:outline-accent">
            SOJI<span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent-strong">Academy</span>
          </Link>
          {learner && <Link href="/academy/me" className="hidden min-h-11 items-center text-sm font-medium text-text-muted hover:text-text sm:flex">{c.shell.myPath}</Link>}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {learner ? (
            <AccountMenu
              name={learner.name}
              email={learner.email}
              initials={initialsOf(learner.name)}
              paid={paid}
              logoutAction={logout}
              labels={{ account: c.shell.account, myPath: c.shell.myPath, terms: c.shell.terms, backToSite: c.shell.backToSite, logout: c.nav.logout, full: c.shell.fullAccess, free: c.shell.freeAccount, signedAs: c.shell.yourName.replace("{name}", "").trim() || c.shell.account }}
            />
          ) : (
            <>
              <Link href="/" className="hidden min-h-11 items-center text-sm text-text-muted hover:text-text sm:flex">{c.shell.backToSite}</Link>
              <Link href="/academy/login" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-text hover:border-accent/50">{c.shell.loginCta}</Link>
              <Link href="/academy/signup?src=topbar" className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-4 text-sm font-semibold text-white hover:opacity-90">{c.shell.signupCta}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
