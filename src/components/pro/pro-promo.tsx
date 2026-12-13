import Image from "next/image";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { fill, proCopy } from "@/lib/pro/copy";
import { waitlistState } from "@/lib/pro/waitlist";
import { readPublicLaunch } from "@/lib/app/settings";
import { appLinks, launchCopy } from "@/lib/pro/launch";
import { ondaBSite } from "@/lib/pro/onda-b-server";
import { ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";

/**
 * SOJI Pro promotion outside /pro (spec ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12 §4): a band on the home page and one card per
 * page in context (job, after applying, blog, calculator, CV Review delivery). One app CTA per page, never next to the CV Review one.
 */

/** Screenshots exist in the app's languages (EN/PT/ES); other site languages show the English app. */
export const proShot = (locale: string, name: string) => `/pro/${locale === "pt" || locale === "es" ? locale : "en"}_${name}.png`;

// Some old CV Review reports have no locale: never let a bad tag break the page (prod error 2026-11-18).
const eur = (cents: number, locale: string) => {
  const opts = { style: "currency", currency: "EUR", maximumFractionDigits: 0 } as const;
  try {
    return new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale || "en", opts).format(cents / 100);
  } catch {
    return new Intl.NumberFormat("en", opts).format(cents / 100);
  }
};

async function seatsLine(locale: string) {
  const open = await waitlistState();
  if (!open.wave) return null;
  const c = proCopy(locale).cta;
  // Below 10 confirmed founders: "50 founder seats at …", not a small count (owner 2026-11-13).
  const few = open.wave === 1 && open.taken < 10;
  return fill(few ? c.seatsFew : c.seats, { left: open.left, total: open.total, price: eur(open.price.month, locale) });
}

export async function ProHomeBand({ locale }: { locale: string }) {
  const c = proCopy(locale);
  // Public launch (app_public_launch + App on): sign-up first, no founder seat counter (launch.ts).
  const launchHome = (await readPublicLaunch()) ? launchCopy(locale).home : null;
  // Onda B (2026-12-13): no free week; "free plan forever · Pro from 6,90 €".
  const ob = launchHome ? await ondaBSite().catch(() => null) : null;
  const launch = launchHome && ob?.on ? { ...launchHome, note: withPrices(ondaBSiteCopy(locale).entry.note, locale, ob.settings.ondaBAnchor) } : launchHome;
  const seats = launch ? null : await seatsLine(locale);
  return (
    <section className="relative overflow-hidden py-20 sm:py-24">
      <div aria-hidden className="pointer-events-none absolute top-1/2 right-0 h-[560px] w-[760px] max-w-[160vw] -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(99,102,241,0.28),transparent_72%)]" />
      <Container className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
        <div>
          <p className="inline-flex h-7 items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.03] px-3 text-[12.5px] text-text-muted">
            <Sparkles className="size-3.5 text-accent-strong" aria-hidden />
            {c.home.eyebrow}
          </p>
          <h2 className="mt-5 font-display text-3xl leading-[1.08] font-semibold tracking-[-0.035em] text-balance text-text sm:text-4xl">{c.home.title} {c.home.titleSerif}</h2>
          <p className="mt-4 max-w-lg leading-relaxed text-text-muted">{c.home.body}</p>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text/85">
            {c.home.points.map((p) => (
              <li key={p} className="flex items-center gap-1.5">
                <Check className="size-4 text-accent-strong" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {launch ? (
              <>
                <a href={appLinks(locale, "home").signup} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">
                  {launch.cta}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
                <Link href="/pro?src=home" className="text-sm font-semibold text-accent-strong underline-offset-4 hover:underline">
                  {launch.more}
                </Link>
                <span className="text-[13px] text-text-muted">{launch.note}</span>
              </>
            ) : (
              <>
                <Link href="/pro?src=home" className="inline-flex h-11 items-center gap-2 rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">
                  {c.home.cta}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                {seats && <span className="text-[13px] text-text-muted">{seats}</span>}
              </>
            )}
          </div>
        </div>
        <Link href="/pro?src=home" tabIndex={-1} aria-hidden className="block overflow-hidden rounded-xl border border-white/[0.14] bg-[#0b0b0f] shadow-[0_40px_120px_-30px_rgba(99,102,241,0.45)]">
          <Image src={proShot(locale, "app")} alt="" width={2560} height={1600} sizes="(min-width: 1024px) 640px, 100vw" className="block h-auto w-full" />
        </Link>
      </Container>
    </section>
  );
}

export type ProCtaKind = "job" | "applied" | "blog" | "calculator" | "cv";

export async function ProCta({ locale, kind }: { locale: string; kind: ProCtaKind }) {
  const c = proCopy(locale);
  const t = c.cta[kind];
  // Public launch: founder seats are no longer on offer, so the seat line goes (the card still leads to /pro).
  const seats = (await readPublicLaunch()) ? null : await seatsLine(locale);
  return (
    <aside className="relative overflow-hidden rounded-2xl border border-accent/40 bg-[linear-gradient(135deg,rgba(99,102,241,0.14),rgba(99,102,241,0.03)_60%)] p-6">
      <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent-strong uppercase">
        <Sparkles className="size-3.5" aria-hidden />
        SOJI Pro
      </p>
      <h2 className="mt-2 font-display text-lg font-semibold text-text">{t.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{t.body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={`/pro?src=${kind}`} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent-button px-4 text-sm font-semibold text-white hover:opacity-90">
          {c.cta.button}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        {seats && <span className="text-xs text-text-muted">{seats}</span>}
      </div>
    </aside>
  );
}
