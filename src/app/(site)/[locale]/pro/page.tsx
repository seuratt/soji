import type { Metadata } from "next";
import Image from "next/image";
import { Instrument_Serif } from "next/font/google";
import { setRequestLocale } from "next-intl/server";
import { Check, ChevronDown, Minus } from "lucide-react";
import { Container } from "@/components/container";
import { PricingCards, Points, SeatBar, WaitlistForm } from "@/components/pro/pro-parts";
import { fill, proCopy, type ProCopy } from "@/lib/pro/copy";
import { MIN_COMPANIES, proSiteStats, roughFigure } from "@/lib/pro/site-stats";
import { getSiteNumbers, updatedStamp } from "@/lib/site-numbers";
import { numbersCopy } from "@/lib/site-numbers-copy";
import { ProMatchExplainer } from "@/components/pro/pro-match-explainer";
import { PRO_EXAMPLE } from "@/lib/pro/example";
import { waitlistState } from "@/lib/pro/waitlist";
import { getAppSettings, publicLaunchLive } from "@/lib/app/settings";
import { appPath } from "@/lib/app/copy";
import { PRO_NORMAL, PRO_WAVES } from "@/lib/pro/waves";
import { countryFromHeaders, regionalEligible, regionalPrice } from "@/lib/pro/regions";
import { headers } from "next/headers";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";
import { routing } from "@/i18n/routing";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { proShot } from "@/components/pro/pro-promo";
import { cleanSource } from "@/lib/pro/waves";
import { bfCopy, bfOn, group1Closed } from "@/lib/pro/black-friday";
import { appLinks, launchCopy, launchProCopy } from "@/lib/pro/launch";
import { ProLandingV3 } from "@/components/pro/v3/pro-landing-v3";
import { buildProV3, proV3Copy } from "@/components/pro/v3/build";
import { lettersV3Copy } from "@/components/pro/v3/letters-v3";
import { prepLettersSite } from "@/lib/app/prep-letters-server";
import { ondaBSite } from "@/lib/pro/onda-b-server";
import { ONDA_B_PRICE } from "@/lib/pro/onda-b";
import { ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";
import { founderJsonLd } from "@/lib/site-entity";

/**
 * Public SOJI Pro page (spec docs/ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12.md, ticket APP-110).
 * The seat counter and the price on offer come from the founder waitlist (src/lib/pro/waitlist.ts).
 */
// The seat counter must be fresh after each confirmation.
export const dynamic = "force-dynamic";

const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], variable: "--font-pro-serif" });

type Params = Promise<{ locale: string }>;

/** Shown under the FAQ ("Updated …"); change it when the offer or the facts on this page change. */
const PAGE_UPDATED = "2026-12-07";

/** Open Graph locale codes (language_TERRITORY) for the site languages. */
const OG_LOCALE: Record<string, string> = { en: "en_US", pt: "pt_PT", es: "es_ES", fr: "fr_FR", de: "de_DE", it: "it_IT", hi: "hi_IN" };

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = structuredClone(proCopy(locale));
  // v3 landing live: its own title and description (the entity definition, AEO decisions 2026-12-11).
  const settings = await getAppSettings();
  const ondaB = await ondaBSite();
  if (publicLaunchLive(settings) && (settings.proLandingV3 || ondaB.on)) {
    const letters = await prepLettersSite();
    const v3 = letters ? lettersV3Copy(proV3Copy(locale), locale) : proV3Copy(locale);
    const desc = ondaB.on && !letters ? withPrices(ondaBSiteCopy(locale).v3["meta.desc"] ?? v3["meta.desc"], locale, settings.ondaBAnchor) : v3["meta.desc"];
    c.meta = { ...c.meta, title: v3["meta.title"], description: desc };
  }
  const social = socialImages(c.meta.title, "SOJI Pro");
  return {
    // Absolute: the title already starts with the brand, so the layout's " — SOJI" suffix would repeat it.
    title: { absolute: c.meta.title },
    description: c.meta.description,
    alternates: pageAlternates(locale, "pro"),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: localizedUrl(locale, "/pro"),
      locale: OG_LOCALE[locale] ?? "en_US",
      alternateLocale: routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l] ?? l),
      title: c.meta.title,
      description: c.meta.description,
      ...social.openGraph,
    },
    twitter: { card: "summary_large_image", title: c.meta.title, description: c.meta.description, ...social.twitter },
  };
}

function Serif({ children, aura }: { children: React.ReactNode; aura?: boolean }) {
  return <span className={cn("font-[family-name:var(--font-pro-serif)] text-[1.06em] font-normal tracking-[-0.01em] italic", aura && "pro-aura-word")}>{children}</span>;
}

function Eyebrow({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return (
    <p className={cn("flex", center && "justify-center")}>
      <span className="inline-flex h-7 items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.03] px-3 text-[12.5px] text-text-muted">
        <i className="size-1.5 rounded-full bg-accent-strong shadow-[0_0_10px_var(--color-accent)]" aria-hidden />
        {children}
      </span>
    </p>
  );
}

function H2({ title, serif, center, className }: { title: string; serif: string; center?: boolean; className?: string }) {
  return (
    <h2 className={cn("mt-5 text-[clamp(30px,4.2vw,50px)] leading-[1.06] font-semibold tracking-[-0.04em] text-balance", center && "text-center", className)}>
      {title} <Serif>{serif}</Serif>
    </h2>
  );
}

function Shot({ locale, name, alt, priority, className }: { locale: string; name: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-white/[0.14] bg-[#0b0b0f] shadow-[0_0_0_1px_rgba(0,0,0,0.6),0_40px_120px_-30px_rgba(99,102,241,0.45)]", className)}>
      <div className="flex h-8 items-center gap-1.5 border-b border-white/[0.08] px-3" aria-hidden>
        <i className="size-2.5 rounded-full bg-white/20" />
        <i className="size-2.5 rounded-full bg-white/20" />
        <i className="size-2.5 rounded-full bg-white/20" />
      </div>
      <Image src={proShot(locale, name)} alt={alt} width={2560} height={1600} priority={priority} sizes="(min-width: 1152px) 1100px, 100vw" className="block h-auto w-full" />
    </div>
  );
}

/** Public launch (`app_public_launch` + App on): the two App buttons that take the place of the waitlist form. */
function AppButtons({ signup, login, signupLabel, loginLabel }: { signup: string; login: string; signupLabel: string; loginLabel: string }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
      <a href={signup} className="flex h-11 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold text-[#09090b] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {signupLabel}
      </a>
      <a href={login} className="flex h-11 items-center justify-center rounded-xl border border-white/[0.14] px-6 text-sm font-semibold hover:bg-white/[0.05]">
        {loginLabel}
      </a>
    </div>
  );
}

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto size-4 text-accent-strong" aria-label="✓" />;
  if (v === false) return <Minus className="mx-auto size-4 text-white/25" aria-label="—" />;
  return <span className="text-[13px] text-text-muted">{v}</span>;
}

/** "What you do today" (council 2026-11-16, Dunford): the real alternative, spreadsheet + ChatGPT, next to SOJI Pro. */
function TodayTable({ c }: { c: ProCopy }) {
  const t = c.why.table;
  return (
    <div className="mt-14 overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <caption className="sr-only">{t.caption}</caption>
        <thead>
          <tr className="bg-white/[0.03] text-left">
            <th scope="col" className="w-[28%] px-4 py-3.5 font-medium text-text-muted sm:px-6">
              {t.task}
            </th>
            <th scope="col" className="px-4 py-3.5 font-semibold">
              {t.today}
            </th>
            <th scope="col" className="bg-accent-soft/60 px-4 py-3.5 font-semibold text-accent-strong">
              {t.pro}
            </th>
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r) => (
            <tr key={r.label} className="border-t border-white/[0.07]">
              <th scope="row" className="px-4 py-3.5 text-left font-normal text-text/90 sm:px-6">
                {r.label}
              </th>
              <td className="px-4 py-3.5 text-text-muted">{r.today}</td>
              <td className="bg-accent-soft/25 px-4 py-3.5">{r.pro}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CompareTable({ c }: { c: ProCopy }) {
  const t = c.compare;
  return (
    <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-2xl border border-white/10">
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">
          {t.free} vs {t.pro}
        </caption>
        <thead>
          <tr className="bg-white/[0.03] text-left">
            <th scope="col" className="w-[46%] px-4 py-3.5 font-medium text-text-muted sm:px-6">
              {t.feature}
            </th>
            <th scope="col" className="px-2 py-3.5 text-center font-semibold">
              {t.free}
            </th>
            <th scope="col" className="bg-accent-soft/60 px-2 py-3.5 text-center font-semibold text-accent-strong">
              {t.pro}
            </th>
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r) => (
            <tr key={r.label} className="border-t border-white/[0.07]">
              <th scope="row" className="px-4 py-3.5 text-left font-normal text-text/90 sm:px-6">
                {r.label}
              </th>
              <td className="px-2 py-3.5 text-center">
                <Cell v={r.free} />
              </td>
              <td className="bg-accent-soft/25 px-2 py-3.5 text-center">
                <Cell v={r.pro} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ProPage({ params, searchParams }: { params: Params; searchParams: Promise<{ src?: string }> }) {
  const { locale } = await params;
  const src = cleanSource((await searchParams).src);
  setRequestLocale(locale);
  const [open, settings] = await Promise.all([waitlistState(), getAppSettings()]);
  const appOn = settings.enabled;
  // Public launch (Pedro 2026-12-07): no waitlist, App buttons instead. Only while the App is reachable; otherwise the waitlist stays.
  const launched = publicLaunchLive(settings);
  // /pro v3 (Pedro 2026-12-11): the new landing while the App is open to the public; AppSetting pro_landing_v3=off brings this page back.
  // Onda B shows its prices only on v3, so it brings v3 with it.
  if (launched && (settings.proLandingV3 || (await ondaBSite()).on)) return renderProV3(locale);
  const base = proCopy(locale, settings.earlyDays);
  // Open roles from the one daily summary (site-numbers.ts, Onda 2); companies and new roles from site-stats.ts.
  const [site, numbers] = await Promise.all([proSiteStats().catch(() => ({ companies: 0, recent: 0 })), getSiteNumbers().catch(() => null)]);
  const nc = numbersCopy(locale);
  // After both founder groups are full the counter shows the last group as full (spec §2: "Avisa-me no lançamento").
  const total = open.wave ? open.total : PRO_WAVES[PRO_WAVES.length - 1].size;
  const takenInWave = open.wave ? open.taken : total;
  const left = open.left;
  // Owner 2026-11-13: below 10 confirmed founders show "50 founder seats", not "1 of 50 taken".
  // Regional pricing (owner 2026-11-13): visitors from the regional list see the 50% price.
  const ipCountry = countryFromHeaders(await headers());
  const regional = regionalEligible(null, ipCountry);
  const wave = regional ? regionalPrice(open.price) : open.price;
  const normalPrice = regional ? regionalPrice(PRO_NORMAL) : PRO_NORMAL;
  // Pedro 2026-12-07: /pro says nothing about regional prices, so the "reduced price for {country}" note is hidden too.
  const regionalNote: string | null = null;
  const priceText = new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(wave.month / 100);
  // At the public launch new accounts pay the normal price (founder prices stay with the founder-list e-mails, see launch.ts).
  const lc = launched ? launchCopy(locale) : null;
  const eurN = (cents: number) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
  const c = lc ? launchProCopy(base, lc, { month: eurN(PRO_NORMAL.month), year: eurN(PRO_NORMAL.year) }) : base;
  const links = appLinks(locale, "pro");
  // Black Friday (Pedro, 2026-11-26): shown while the deadline has not passed and group 1 has seats; disappears by itself.
  const bf = !launched && bfOn() && open.wave === 1 ? bfCopy(locale) : null;
  const eur0 = (cents: number) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
  const bfAfter = eur0((regional ? regionalPrice(PRO_WAVES[1]) : PRO_WAVES[1]).month);
  const stage = open.wave === 1 ? "1" : open.wave === 2 ? "2" : "full";
  const pill = fill(stage === "1" ? c.hero.pill : stage === "2" ? c.hero.pill2 : c.hero.pillFull, { total, price: priceText });
  const after = stage === "1" ? c.hero.after : stage === "2" ? c.hero.after2 : c.hero.afterFull;
  const few = stage === "1" && takenInWave < 10;
  // D1 (APP-555): after 30/11 group 1 is closed to newcomers but may hold more than 50 seats (every saved seat is honoured),
  // so it is never shown as "N/50"; group 2 keeps its own counter.
  const closedNote = stage !== "1" && group1Closed() ? c.hero.group1Closed : null;
  const badge = few ? fill(c.pricing.badgeFew, { total }) : stage === "1" ? c.pricing.badge : stage === "2" ? c.pricing.badge2 : c.pricing.badgeFull;
  // Rounded down and written short ("7,8 M+"). Companies and new jobs leave Worldwide out, so they are lower bounds ("+");
  // a figure of 0, or fewer than MIN_COMPANIES companies, is left out rather than shown.
  const figureOf = { jobs: numbers ? roughFigure(numbers.total, locale) : null, companies: site.companies >= MIN_COMPANIES ? roughFigure(site.companies, locale, true) : null, recent: roughFigure(site.recent, locale, true) };
  const figures = c.why.stats
    .map((s) => ({ label: s.label, value: figureOf[(s.value.match(/\{(\w+)\}/)?.[1] ?? "") as keyof typeof figureOf] }))
    .filter((s): s is { label: string; value: string } => !!s.value);
  const ex = PRO_EXAMPLE;
  const exDate = new Intl.DateTimeFormat(locale === "pt" ? "pt-PT" : locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(ex.job.seen));

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: "SOJI Pro", url: localizedUrl(locale, "/pro") },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "SOJI Pro",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: localizedUrl(locale, "/pro"),
      description: c.meta.description,
      // The public founder price (not the visitor's regional one); Pro is not on sale yet, so the paid offers are pre-orders.
      // At the public launch: the normal price new accounts pay, on sale now.
      offers: [
        { "@type": "Offer", name: c.pricing.freeName, price: "0", priceCurrency: "EUR", url: localizedUrl(locale, "/pro") },
        ...(
          [
            [(launched ? PRO_NORMAL : open.price).month, "MON", c.pricing.monthly],
            [(launched ? PRO_NORMAL : open.price).year, "ANN", c.pricing.yearly],
          ] as const
        ).map(([cents, unit, label]) => ({
          "@type": "Offer",
          name: `${c.pricing.proName} · ${label}`,
          price: (cents / 100).toFixed(2),
          priceCurrency: "EUR",
          availability: launched ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          url: `${localizedUrl(locale, "/pro")}#price`,
          priceSpecification: { "@type": "UnitPriceSpecification", price: (cents / 100).toFixed(2), priceCurrency: "EUR", unitCode: unit },
        })),
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <div className={cn(serif.variable, "relative overflow-x-clip")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

      {/* Hero */}
      <section className="relative pt-16 text-center sm:pt-24" id="join">
        <div aria-hidden className="pro-aura pointer-events-none absolute top-[300px] left-1/2 h-[760px] w-[1200px] max-w-[200vw] -translate-x-1/2" />
        <Container className="relative">
          {bf && (
            <aside aria-label={bf.kicker} className="mx-auto mb-10 max-w-3xl rounded-2xl border border-amber-300/40 bg-amber-300/[0.08] px-5 py-5 text-left sm:px-7">
              <p className="text-xs font-semibold tracking-[0.14em] text-amber-200 uppercase">{bf.kicker}</p>
              <p className="mt-2 text-lg font-semibold text-text sm:text-xl">{fill(bf.title, { price: priceText })}</p>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{fill(bf.body, { price: priceText, after: bfAfter })}</p>
              <a href="#join-form" className="mt-4 inline-flex rounded-full bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#1a1405] hover:opacity-90">{bf.cta} →</a>
            </aside>
          )}
          <Eyebrow center>{lc ? lc.pill : pill}</Eyebrow>
          <h1 className="mx-auto mt-6 max-w-4xl text-[clamp(38px,6.4vw,76px)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance">
            {c.hero.title} <Serif aura>{c.hero.titleSerif}</Serif>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[clamp(16px,1.6vw,18px)] leading-relaxed text-text-muted">{c.hero.sub}</p>
          {lc ? (
            <div id="join-form" className="mx-auto mt-9 max-w-[480px] scroll-mt-24">
              <AppButtons signup={links.signup} login={links.login} signupLabel={lc.signup} loginLabel={lc.login} />
              <p className="mt-4 flex items-center justify-center gap-1.5 text-[13px] text-text-muted">
                <Check className="size-3.5 text-accent-strong" aria-hidden />
                {lc.assure}
              </p>
              <p className="mt-2 text-[13px] text-text-muted">{lc.browser}</p>
              <p className="mt-2 text-[13px] text-text-muted">{lc.founders}</p>
            </div>
          ) : (
            <div id="join-form" className="mx-auto mt-9 max-w-[480px] scroll-mt-24">
              <WaitlistForm c={c} locale={locale} source={src ?? "hero"} />
              {few ? (
                <p className="mt-4 text-[13px] text-text-muted">{fill(c.hero.seatsFew, { total, price: priceText })}</p>
              ) : (
                <SeatBar className="mt-4" taken={takenInWave} total={total} label={c.hero.seats} after={after} />
              )}
              {closedNote && <p className="mt-2 text-[13px] text-text-muted">{closedNote}</p>}
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-text-muted">
                <Check className="size-3.5 text-accent-strong" aria-hidden />
                {c.hero.assure}
              </p>
              {appOn && (
                <p className="mt-4 text-[13px] text-text-muted">
                  {c.hero.signIn}{" "}
                  <a href={appPath(locale, "/login")} className="font-semibold text-accent-strong hover:underline">
                    {c.hero.signInLink}
                  </a>
                </p>
              )}
            </div>
          )}
          <div className="relative mx-auto mt-16 max-w-5xl">
            <div aria-hidden className="pro-arc" />
            <figure className="relative">
              <div className="pro-tilt"><Shot locale={locale} name="app_matches" alt={c.hero.shotAlt} priority /></div>
              <figcaption className="mt-3 text-center text-sm text-text-muted">{c.hero.shotAlt}</figcaption>
            </figure>
          </div>
        </Container>
      </section>

      {/* Why */}
      <section className="py-24 sm:py-32">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div>
              <Eyebrow>{c.why.eyebrow}</Eyebrow>
              <H2 title={c.why.title} serif={c.why.titleSerif} />
              <p className="mt-6 max-w-xl leading-relaxed text-text-muted">{c.why.body}</p>
              <p className="mt-5 flex max-w-xl flex-wrap gap-x-4 gap-y-1.5 text-sm text-text-muted">
                <span>{c.why.related.lead}</span>
                {(
                  [
                    ["/pay-index", c.why.related.payIndex],
                    ["/freelance-calculator", c.why.related.calculator],
                    ["/platforms", c.why.related.platforms],
                  ] as const
                ).map(([path, label]) => (
                  <a key={path} href={localizedPath(locale, path)} className="font-medium text-accent-strong underline-offset-4 hover:underline">
                    {label}
                  </a>
                ))}
              </p>
              <dl className={cn("mt-10 grid gap-4 border-t border-white/10 pt-8", figures.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
                {figures.map((s) => (
                  <div key={s.label}>
                    <dt className="sr-only">{s.label}</dt>
                    <dd className="text-3xl font-semibold tracking-[-0.03em] tabular-nums sm:text-4xl">{s.value}</dd>
                    <dd className="mt-1.5 text-[13px] leading-snug text-text-muted">{s.label}</dd>
                  </div>
                ))}
              </dl>
              {numbers && figureOf.jobs && (
                <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-text-muted">
                  {fill(nc.updated, { date: updatedStamp(numbers.at) })} · {nc.figureBasis}
                </p>
              )}
            </div>
            <ul className="flex flex-col gap-3 self-center">
              {c.why.pains.map((p) => (
                <li key={p.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <p className="text-lg font-semibold tracking-[-0.01em]">{p.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{p.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <TodayTable c={c} />
        </Container>
      </section>

      {/* Pillars (owner 2026-11-13: three pillars, the rest lives in the comparison table) */}
      <section className="pb-12">
        <Container>
          <Eyebrow center>{c.pillarsTitle.eyebrow}</Eyebrow>
          <H2 center title={c.pillarsTitle.title} serif={c.pillarsTitle.titleSerif} />
          <div className="mt-16 flex flex-col gap-24 sm:gap-32">
            {c.pillars.map((f, i) => (
              <article key={f.key} id={f.key} className={cn("grid scroll-mt-24 items-start gap-10 lg:gap-14", i % 2 === 1 ? "lg:grid-cols-[1.4fr_1fr]" : "lg:grid-cols-[1fr_1.4fr]")}>
                <div className={cn("lg:sticky lg:top-24", i % 2 === 1 && "lg:order-2")}>
                  <Eyebrow>{f.eyebrow}</Eyebrow>
                  <h3 className="mt-5 text-[clamp(26px,3vw,38px)] leading-[1.08] font-semibold tracking-[-0.035em] text-balance">
                    {f.title} <Serif>{f.titleSerif}</Serif>
                  </h3>
                  <p className="mt-4 leading-relaxed text-text-muted">{f.body}</p>
                  <Points items={f.points} accent />
                </div>
                <div className={cn("grid gap-4", i % 2 === 1 && "lg:order-1")}>
                  <Shot locale={locale} name={f.shots[0]!} alt={f.shotAlts[0]!} />
                  {f.shots.length > 1 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {f.shots.slice(1).map((s, j) => (
                        <Shot key={s} locale={locale} name={s} alt={f.shotAlts[j + 1]!} />
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Onda 2: how the compatibility is calculated, and a demo without an account (3 questions, 3 real roles) */}
      <ProMatchExplainer locale={locale} signupHref={launched ? appLinks(locale, "pro_demo").signup : "#join-form"} ipCountry={ipCountry} />

      {/* Example (labelled: invented person, real ad) */}
      <section className="py-24 sm:py-32" id="example">
        <Container>
          <Eyebrow center>{c.example.eyebrow}</Eyebrow>
          <H2 center title={c.example.title} serif={c.example.titleSerif} />
          <p className="mx-auto mt-5 max-w-xl text-center text-sm text-text-muted">{c.example.label}</p>
          <div className="mx-auto mt-10 max-w-5xl rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-8">
            <p className="text-[15px] font-semibold">
              {ex.job.title} <span className="font-normal text-text-muted">· {ex.job.company} · {ex.job.location}</span>
            </p>
            <p className="mt-1 text-[13px] text-text-muted">{fill(c.example.seen, { date: exDate })}</p>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {(
                [
                  [c.example.before, ex.base, false],
                  [c.example.after, ex.tailored, true],
                ] as const
              ).map(([label, cv, tailored]) => (
                <div key={label} lang="en" className={cn("rounded-xl border p-5 text-sm", tailored ? "border-accent/45 bg-accent-soft/10" : "border-white/10")}>
                  <p className={cn("text-xs font-semibold tracking-wide uppercase", tailored ? "text-accent-strong" : "text-text-muted")}>{label}</p>
                  <p className="mt-3 font-semibold">{cv.headline}</p>
                  <p className="mt-3 text-[13px] text-text-muted">{c.example.summary}</p>
                  <p className="mt-1 leading-relaxed">{cv.summary}</p>
                  <p className="mt-4 text-[13px] text-text-muted">
                    {c.example.role}: {cv.experience[0]!.title}, {cv.experience[0]!.company} ({cv.experience[0]!.start}–{cv.experience[0]!.end})
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 leading-relaxed">
                    {cv.experience[0]!.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <p className="mt-4 text-[13px] text-text-muted">{c.example.skills}</p>
                  <p className="mt-1">{cv.skills.join(" · ")}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-white/10 p-5 text-sm">
              <p className="text-xs font-semibold tracking-wide text-text-muted uppercase">{c.example.message}</p>
              <p lang="en" className="mt-3 leading-relaxed">
                {ex.message}
              </p>
            </div>
            <p className="mt-5 flex items-start gap-2 text-[13px] text-text-muted">
              <Check className="mt-0.5 size-3.5 shrink-0 text-accent-strong" aria-hidden />
              {c.example.locked}
            </p>
          </div>
        </Container>
      </section>

      {/* Everything else */}
      <section className="pb-24 sm:pb-32">
        <Container>
          <Eyebrow center>{c.rest.eyebrow}</Eyebrow>
          <H2 center title={c.rest.title} serif={c.rest.titleSerif} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.rest.items.map((x) => (
              <li key={x.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="font-semibold tracking-[-0.01em]">{x.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">{x.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {c.rest.shots.map((name, i) => (
              <Shot key={name} locale={locale} name={name} alt={c.rest.shotAlts[i]!} />
            ))}
          </div>
        </Container>
      </section>

      {/* Compare */}
      <section className="py-24 sm:py-32">
        <Container>
          <Eyebrow center>{c.compare.eyebrow}</Eyebrow>
          <H2 center title={c.compare.title} serif={c.compare.titleSerif} />
          <CompareTable c={c} />
        </Container>
      </section>

      {/* Limits */}
      <section className="pb-24 sm:pb-32">
        <Container>
          <Eyebrow center>{c.limits.eyebrow}</Eyebrow>
          <H2 center title={c.limits.title} serif={c.limits.titleSerif} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {c.limits.items.map((x) => (
              <li key={x.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="font-semibold tracking-[-0.01em]">{x.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">{x.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Pricing */}
      <section className="relative pb-24 sm:pb-32" id="price">
        <div aria-hidden className="pointer-events-none absolute top-1/3 left-1/2 h-[600px] w-[900px] max-w-[200vw] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(64,110,240,0.24),transparent_70%)]" />
        <Container className="relative">
          <Eyebrow center>{c.pricing.eyebrow}</Eyebrow>
          <H2 center title={c.pricing.title} serif={c.pricing.titleSerif} />
          <p className="mx-auto mt-5 max-w-xl text-center leading-relaxed text-text-muted">{c.pricing.lead}</p>
          {lc ? (
            <PricingCards c={c} locale={locale} wave={normalPrice} normal={normalPrice} left={left} badge={lc.badge} regionalNote={regionalNote} freeHref={links.signup} proHref={links.signup} fixedNote={false} priceNote={lc.priceTerms} />
          ) : (
            <PricingCards c={c} locale={locale} wave={wave} normal={normalPrice} left={left} badge={badge} regionalNote={regionalNote} />
          )}
          {lc && (
            <section aria-labelledby="pro-trial" className="mx-auto mt-8 max-w-4xl rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-7">
              <h3 id="pro-trial" className="text-[15px] font-semibold">
                {lc.trialTitle}
              </h3>
              <ol className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-text-muted">
                {lc.trial.map((line, i) => (
                  <li key={line} className="flex gap-3">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-strong" aria-hidden>
                      {i + 1}
                    </span>
                    {line}
                  </li>
                ))}
              </ol>
            </section>
          )}
          <ul className="mt-7 flex flex-wrap justify-center gap-x-7 gap-y-2 text-[13px] text-text-muted">
            {(lc ? [...c.pricing.assure, lc.browser] : c.pricing.assure).map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-accent-strong" aria-hidden />
                {a}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* FAQ */}
      <section className="pb-24 sm:pb-32">
        <Container className="max-w-3xl">
          <Eyebrow center>{c.faq.eyebrow}</Eyebrow>
          <H2 center title={c.faq.title} serif={c.faq.titleSerif} />
          <div className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {c.faq.items.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-3 leading-relaxed text-text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-center text-[13px] text-text-muted">
            {fill(c.trust.updated, { date: new Intl.DateTimeFormat(locale === "pt" ? "pt-PT" : locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(PAGE_UPDATED)) })}
            {" · "}
            <a href={localizedPath(locale, "/about")} className="underline-offset-4 hover:text-text hover:underline">
              {c.trust.madeBy}
            </a>
          </p>
        </Container>
      </section>

      {/* Final CTA */}
      <section className="pb-10 text-center">
        <Container>
          <H2 center title={c.final.title} serif={c.final.titleSerif} className="mx-auto max-w-3xl" />
          {lc ? (
            <>
              <p className="mt-4 text-text-muted">{lc.finalSub}</p>
              <div className="mx-auto mt-8 max-w-[480px]">
                <AppButtons signup={links.signup} login={links.login} signupLabel={lc.signup} loginLabel={lc.login} />
                <p className="mt-4 text-[13px] text-text-muted">{lc.founders}</p>
              </div>
            </>
          ) : (
            <>
              <p className="mt-4 text-text-muted">{stage === "full" ? c.final.subFull : fill(few ? c.final.subFew : c.final.sub, { left, total, price: priceText })}</p>
              <div className="mx-auto mt-8 max-w-[480px]">
                <WaitlistForm c={c} locale={locale} source={src ?? "final"} id="pro-email-final" />
                {!few && <SeatBar className="mt-4" taken={takenInWave} total={total} />}
                {closedNote && <p className="mt-2 text-[13px] text-text-muted">{closedNote}</p>}
              </div>
            </>
          )}
        </Container>
        <p aria-hidden className="mt-24 text-[clamp(84px,19vw,250px)] leading-[0.8] font-bold tracking-[-0.06em] text-white/[0.06] select-none">
          SOJI Pro
        </p>
      </section>
    </div>
  );
}

/** /pro v3: real roles, snapshot map, regional price (src/components/pro/v3/build.ts). */
async function renderProV3(locale: string) {
  const ipCountry = countryFromHeaders(await headers());
  // Onda B (2026-12-13): one price for every country, old price struck through, the pass and the 3-months plan.
  const b = await ondaBSite();
  const { html, payload, copy, updatedAt } = await buildProV3(locale, ipCountry, b.on ? false : regionalEligible(null, ipCountry), b.on ? { anchor: b.settings.ondaBAnchor } : null, await prepLettersSite());
  const meta = { description: copy["meta.desc"] };
  const plain = (s: string) => s.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: "SOJI Pro", url: localizedUrl(locale, "/pro") },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${localizedUrl(locale, "/pro")}#page`,
      url: localizedUrl(locale, "/pro"),
      name: copy["meta.title"],
      description: copy["meta.desc"],
      inLanguage: locale,
      dateModified: updatedAt,
      author: founderJsonLd(),
      publisher: { "@id": `${SITE_URL}/#organization` },
      about: { "@id": `${localizedUrl(locale, "/pro")}#app` },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "@id": `${localizedUrl(locale, "/pro")}#app`,
      name: "SOJI Pro",
      publisher: { "@id": `${SITE_URL}/#organization` },
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: localizedUrl(locale, "/pro"),
      description: meta.description,
      // The normal price new accounts pay (not the visitor's regional one).
      offers: [
        { "@type": "Offer", name: plain(copy["pc.fn"]), price: "0", priceCurrency: "EUR", url: localizedUrl(locale, "/pro") },
        ...(
          (b.on
            ? [
                [ONDA_B_PRICE.pass, "DAY", ondaBSiteCopy(locale).plans.pass.name],
                [ONDA_B_PRICE.month, "MON", copy["pc.m"]],
                [ONDA_B_PRICE.quarter, "QAN", ondaBSiteCopy(locale).plans.quarter.name],
                [ONDA_B_PRICE.year, "ANN", copy["pc.y"]],
              ]
            : [
                [PRO_NORMAL.month, "MON", copy["pc.m"]],
                [PRO_NORMAL.year, "ANN", copy["pc.y"]],
              ]) as [number, string, string][]
        ).map(([cents, unit, label]) => ({
          "@type": "Offer",
          name: `SOJI Pro · ${label}`,
          price: (cents / 100).toFixed(2),
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
          url: `${localizedUrl(locale, "/pro")}#price`,
          priceSpecification: { "@type": "UnitPriceSpecification", price: (cents / 100).toFixed(2), priceCurrency: "EUR", unitCode: unit },
        })),
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: copy.fq.map(([q, a]) => ({ "@type": "Question", name: plain(q), acceptedAnswer: { "@type": "Answer", text: plain(a) } })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <ProLandingV3 html={html} payload={payload} />
    </>
  );
}

