import { Link } from "@/i18n/navigation";
import { getAcademySettings } from "@/lib/academy/settings";
import { academyLocale } from "@/lib/academy/locale";
import { PROMO_COPY } from "@/lib/academy/copy-sales";

/** A discreet card that points to the Academy. Hidden while the Academy is not open to the public. No urgency, no income promise. */
export async function AcademyPromo({ variant, locale, src }: { variant: "cv" | "blog" | "job" | "home"; locale: string; src: string }) {
  if (!(await getAcademySettings()).enabled) return null;
  const c = PROMO_COPY[academyLocale(locale)][variant];
  return (
    <aside className="flex flex-col gap-4 rounded-3xl border border-accent/30 bg-accent-soft p-6 sm:flex-row sm:items-center sm:justify-between" aria-label={c.title}>
      <div className="flex items-start gap-4">
        <span aria-hidden className="text-3xl leading-none">🎓</span>
        <div>
          <h2 className="font-display text-xl font-semibold text-text">{c.title}</h2>
          <p className="mt-1 max-w-xl text-text-muted">{c.body}</p>
        </div>
      </div>
      <Link href={`/academy?src=${src}`} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90">{c.cta}</Link>
    </aside>
  );
}
