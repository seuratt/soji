import { Link } from "@/i18n/navigation";
import { getAcademySettings } from "@/lib/academy/settings";
import { academyLocale } from "@/lib/academy/locale";
import { PROMO_COPY } from "@/lib/academy/copy-sales";

/** A discreet card that points to the Academy. Hidden while the Academy is not open to the public. No urgency, no income promise. */
export async function AcademyPromo({ variant, locale, src }: { variant: "cv" | "blog" | "job" | "home"; locale: string; src: string }) {
  if (!(await getAcademySettings()).enabled) return null;
  const c = PROMO_COPY[academyLocale(locale)][variant];
  // Container query, not the viewport: the same card sits in the 320px job-page aside and in wide blog/home columns. The text
  // always gets the room (flex-1, min-w-0); the button goes to its right only when the card itself is wide enough (@xl = 36rem),
  // otherwise under the text at full width. Below @sm (24rem) the emoji sits above the text so the words keep the whole width.
  return (
    <div className="@container">
      <aside className="rounded-3xl border border-accent/30 bg-accent-soft p-5 @xl:p-6" aria-label={c.title}>
        <div className="flex flex-col gap-4 @xl:flex-row @xl:items-center">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-3 @sm:flex-row @sm:gap-4">
            <span aria-hidden className="text-3xl leading-none">🎓</span>
            <div className="w-full min-w-0 flex-1">
              <h2 className="font-display text-lg font-semibold text-pretty text-text @xl:text-xl">{c.title}</h2>
              <p className="mt-1 max-w-xl text-pretty text-text-muted">{c.body}</p>
            </div>
          </div>
          <Link href={`/academy?src=${src}`} className="inline-flex min-h-12 w-full shrink-0 items-center justify-center rounded-full bg-accent-button px-6 text-sm font-semibold text-white hover:opacity-90 @xl:w-auto">{c.cta}</Link>
        </div>
      </aside>
    </div>
  );
}
