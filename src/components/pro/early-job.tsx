import { Lock, Sparkles } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { fill, proCopy } from "@/lib/pro/copy";
import { formatDate } from "@/lib/utils";

/**
 * Public page of a job still in SOJI Pro early access (spec 2026-11-12): title and company only, no apply link, out of the
 * index until it goes public. Doubles as a showcase for SOJI Pro.
 */
export function EarlyJob({ locale, title, company, publicAt, days }: { locale: string; title: string; company: string; publicAt: Date; days: number }) {
  const c = proCopy(locale, days).early;
  return (
    <Container className="py-14 sm:py-20">
      <Link href="/jobs" className="text-sm font-medium text-text-muted hover:text-text">
        ← {c.browse}
      </Link>
      <div className="mt-6 max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">
          <Sparkles className="size-3.5" aria-hidden />
          {c.badge}
        </span>
        <h1 className="font-display mt-4 text-3xl leading-tight font-semibold text-text sm:text-4xl">{title}</h1>
        <p className="mt-2 text-lg text-text-muted">{company}</p>
        <div className="mt-8 rounded-2xl border border-accent/40 bg-[linear-gradient(135deg,rgba(99,102,241,0.14),rgba(99,102,241,0.03)_60%)] p-6">
          <p className="flex items-center gap-2 font-semibold text-text">
            <Lock className="size-4 text-accent-strong" aria-hidden />
            {c.title}
          </p>
          <p className="mt-2 leading-relaxed text-text-muted">{fill(c.body, { date: formatDate(publicAt, locale) })}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/pro?src=job" className="rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">
              {c.cta}
            </Link>
            <Link href="/jobs" className="rounded-full border border-line px-5 py-3 text-sm font-semibold text-text-muted hover:border-accent/50 hover:text-text">
              {c.browse}
            </Link>
          </div>
        </div>
      </div>
    </Container>
  );
}
