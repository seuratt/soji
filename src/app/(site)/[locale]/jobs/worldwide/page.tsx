import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { FilterMenu } from "@/components/filter-menu";
import { Pagination } from "@/components/pagination";
import { UpdatedLine } from "@/components/updated-line";
import { ListFaq } from "@/components/list-faq";
import { collectionPageJsonLd, faqPageJsonLd, worldListFaq } from "@/lib/list-schema";
import { formatDate } from "@/lib/utils";
import { jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { listWorldJobs, worldFacetCounts, worldLastChecked, worldVisaCountries, WORLD_MAX_PAGE, WORLD_PAGE_SIZE } from "@/lib/world/queries";
import { Link } from "@/i18n/navigation";
import { visaCopy, visaHubPath, countryName, inCountry } from "@/lib/world/visa-copy";
import { hubIndexable } from "@/lib/hub-intro";
import { formatWorldSalary, OFFICE_DAY_BUCKETS, worldFilterCopy, type OfficeDayBucket } from "@/lib/world/filter-copy";
import { WORK_MODES, type WorkMode } from "@/lib/world/store";
import { WORLD_LIST, WORLD_LIST_INDEXED, worldCopy, worldListPath } from "@/lib/world/copy";
import { TECH_LIST } from "@/lib/tech-jobs/paths";
import { techCopyLocale } from "@/lib/tech-jobs/copy";
import { TECH_AREAS, TECH_REGIONS } from "@/lib/tech-jobs/classify";
import { countryNames } from "@/lib/tech-jobs/queries";
import { PartnerJobs } from "@/components/partner-jobs";
import { WORLD_BUSY } from "@/lib/world/busy-copy";
import { VisitorMark } from "@/components/visitor-mark";
import { visitorToken } from "@/lib/bot-gate";
import { getWorldGeoHubsOn } from "@/lib/world/geo-hubs";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";
import { COUNTRIES_INDEX, countryHubPath, geoHubIndexable } from "@/lib/world/geo-hub-paths";
import { listRoleItems, rolePagesNoindex } from "@/lib/role-pages-noindex";

export const dynamic = "force-dynamic";

type SP = { q?: string; page?: string; mode?: string; country?: string; area?: string; region?: string; loc?: string; visa?: string; salary?: string; days?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };

const pageOf = (raw?: string) => Math.max(1, Math.min(WORLD_MAX_PAGE, Number.parseInt(raw ?? "1", 10) || 1));
const clean = (sp: SP) => ({
  q: (sp.q ?? "").slice(0, 80),
  loc: (sp.loc ?? "").slice(0, 60) || undefined,
  mode: (WORK_MODES as readonly string[]).includes(sp.mode ?? "") ? (sp.mode as WorkMode) : undefined,
  country: /^[A-Z]{2}$/.test(sp.country ?? "") ? sp.country : undefined,
  area: (TECH_AREAS as readonly string[]).includes(sp.area ?? "") ? sp.area : undefined,
  region: (TECH_REGIONS as readonly string[]).includes(sp.region ?? "") ? sp.region : undefined,
  visa: sp.visa === "yes" ? ("yes" as const) : undefined,
  salary: sp.salary === "1" ? true : undefined,
  days: (OFFICE_DAY_BUCKETS as readonly string[]).includes(sp.days ?? "") ? (sp.days as OfficeDayBucket) : undefined,
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const sp = await searchParams;
  const f = clean(sp);
  const c = worldCopy(locale);
  // Indexed: EN/PT/ES, every page of the plain list; a search or a filter is not (same rule as Tech & Startups).
  const index = WORLD_LIST_INDEXED.includes(locale) && !f.q && !f.loc && !f.mode && !f.country && !f.area && !f.region && !f.visa && !f.salary && !f.days;
  const p = pageOf(sp.page);
  // Visa is named only while open roles offer it (QA D4 F-6); the facet counts are cached 10 minutes, so this costs no extra read.
  const visaLive = worldEnabled() ? ((await worldFacetCounts().catch(() => null))?.visa ?? 0) > 0 : false;
  return {
    title: `${visaLive ? c.listMetaTitle : c.listMetaTitleNoVisa}${p > 1 ? ` · ${p}` : ""}`,
    description: visaLive ? c.listMetaDescription : c.listMetaDescriptionNoVisa,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      canonical: `${localizedPath(locale, WORLD_LIST.slice(1))}${p > 1 ? `?page=${p}` : ""}`,
      languages: p > 1 ? undefined : Object.fromEntries([...WORLD_LIST_INDEXED.map((l) => [l, localizedPath(l, WORLD_LIST.slice(1))]), ["x-default", localizedPath("en", WORLD_LIST.slice(1))]]),
    },
  };
}

type Row = Awaited<ReturnType<typeof listWorldJobs>>["jobs"][number];

/** Shown when this filter mix takes too long to read (shared with the App, APP-553 QA I3). */
const BUSY = WORLD_BUSY;

export default async function WorldJobsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!worldEnabled()) notFound();
  const sp = await searchParams;
  const f = clean(sp);
  const p = pageOf(sp.page);
  const c = worldCopy(locale);
  const v = visaCopy(locale);
  const fc = worldFilterCopy(locale);
  let failure: unknown = null;
  // Filter menus, last check and visa countries are snapshot reads (one primary-key lookup each); only the list can be slow.
  const side = await Promise.all([worldFacetCounts(), worldLastChecked(), worldVisaCountries()]).catch((e) => { failure = e; return null; });
  let busy = false;
  const list = side
    ? await listWorldJobs(f, p).catch((e) => {
        console.error("[world] list failed", e instanceof Error ? e.message.slice(0, 160) : "error");
        failure = e;
        return null;
      })
    : null;
  // Unreachable database: the section is off (404). A slow list (a rare filter mix scans millions of rows and hits the 12 s
  // statement limit, 2026-12-01): the page still renders, with a notice instead of roles, never a 500.
  if (!side || (!list && markWorldDown(failure))) { if (markWorldDown(failure)) notFound(); throw failure; }
  if (!list) busy = true;
  const data = list ?? { total: 0, capped: false, jobs: [] as Awaited<ReturnType<typeof listWorldJobs>>["jobs"], totalPages: 1 };
  const [counts, checked, visaCountries] = side;
  if (!busy && p > data.totalPages) notFound();

  type Key = "mode" | "country" | "area" | "region" | "visa" | "salary" | "days";
  const current: Record<Key, string | undefined> = { mode: f.mode, country: f.country, area: f.area, region: f.region, visa: f.visa, salary: f.salary ? "1" : undefined, days: f.days };
  const href = (over: Partial<Record<Key, string | null>> & { page?: number }) => {
    const pick = (k: Key) => (over[k] === undefined ? current[k] : over[k] ?? undefined);
    const next = { q: f.q, loc: f.loc, mode: pick("mode"), country: pick("country"), area: pick("area"), region: pick("region"), visa: pick("visa"), salary: pick("salary"), days: pick("days"), page: over.page ?? 1 };
    const qs = new URLSearchParams(Object.entries(next).flatMap(([k, v]) => (v && !(k === "page" && v === 1) ? [[k, String(v)]] : [])));
    return `${worldListPath(locale)}${qs.size ? `?${qs}` : ""}`;
  };
  /** Same URL without the locale prefix, for the Link-based menus and pagination. */
  const path = (over: Parameters<typeof href>[0]) => href(over).replace(/^\/(pt|es|fr|de|it|hi)(?=\/)/, "");
  const names = countryNames(counts.country.map((x) => x.code), locale);
  // Switch world_geo_hubs on: with no other filter, a country in the menu opens its hub (a crawlable page) instead of ?country=.
  const hubsOn = await getWorldGeoHubsOn();
  const otherFilter = Boolean(f.q || f.loc || f.mode || f.area || f.region || f.visa || f.salary || f.days);
  const countryHref = (code: string, n: number) => (hubsOn && !otherFilter && geoHubIndexable(n) ? countryHubPath(code) : path({ country: code }));
  const card = (j: Row) => ({
    slug: j.slug,
    // Remote roles keep their page in Tech & Startups.
    href: j.techSlug ? `${TECH_LIST}/${j.techSlug}` : `${WORLD_LIST}/${j.slug}`,
    company: j.company, location: j.location || c.modes[j.workMode], remote: j.workMode === "remote",
    // The visa label only on a clear positive signal from the posting (SEO-21).
    badge: [j.workMode === "remote" ? "" : c.modes[j.workMode], j.visa === "yes" ? v.badge : ""].filter(Boolean).join(" · ") || undefined,
    salaryMin: null, salaryMax: null, salaryCurrency: "USD", salaryText: formatWorldSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, locale), title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false,
  });
  const filtered = Boolean(f.q || f.loc || f.mode || f.country || f.area || f.region || f.visa || f.salary || f.days);
  // SEO-09: structured data only where the list is indexed (EN/PT/ES, no search or filter); the FAQ on page 1 of the plain list.
  const indexed = !filtered && WORLD_LIST_INDEXED.includes(locale);
  // The FAQ is written in the copy's language (English for FR/DE/IT/HI), so its dates, country names and lists follow that language.
  const faqLocale = techCopyLocale(locale);
  // Country names with the preposition and article the language needs ("in the United States", "nos Estados Unidos"; QA D4 F-7).
  const faqNames = counts.country.slice(0, 3).map((x) => inCountry(x.code, faqLocale));
  const visaNames = visaCountries.slice(0, 3).map((x) => inCountry(x.code, faqLocale));
  const faq = !filtered && p === 1
    ? worldListFaq(c, { total: data.total, checked: checked ? formatDate(checked, faqLocale) : null, mode: counts.mode, topCountries: counts.country.slice(0, 3).map((x, i) => ({ label: faqNames[i] ?? x.code, n: x.n })), visa: counts.visa, topVisaCountries: visaCountries.slice(0, 3).map((x, i) => ({ label: visaNames[i] ?? x.code, n: x.n })) }, faqLocale)
    : [];
  const jsonLd = indexed
    ? [
        collectionPageJsonLd({
          name: c.listTitle, url: `${localizedUrl(locale, WORLD_LIST.slice(1))}${p > 1 ? `?page=${p}` : ""}`, total: data.total, page: p, pageSize: WORLD_PAGE_SIZE, dateModified: checked,
          // Role pages are indexed in English only (remote roles live in Tech & Startups), so the list points to those URLs;
          // none while the switch role_pages_noindex is on (plan 2026-12-14, phase 1).
          items: listRoleItems(() => data.jobs.map((j) => ({ url: localizedUrl("en", (j.techSlug ? `${TECH_LIST}/${j.techSlug}` : `${WORLD_LIST}/${j.slug}`).slice(1)), name: `${j.title} · ${j.company}` })), await rolePagesNoindex()),
        }),
        ...(faq.length ? [faqPageJsonLd(faq)] : []),
      ]
    : null;
  const visaHubs = visaCountries.filter((x) => hubIndexable(x.n)).slice(0, 12);
  const mark = await visitorToken();
  return (
    <Container className="py-14 sm:py-20">
      <VisitorMark token={mark} />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />}
      <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{c.badge}</span>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{c.listTitle}</h1>
      <UpdatedLine locale={locale} date={checked} />
      <p className="mt-3 max-w-2xl text-text-muted">{counts.visa > 0 ? c.listIntro : c.listIntroNoVisa}</p>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">{c.listHow}</p>
      <form method="get" action={worldListPath(locale)} className="mt-8 flex max-w-2xl flex-col gap-2.5 sm:flex-row" role="search">
        <label htmlFor="world-q" className="sr-only">{c.search}</label>
        <input id="world-q" name="q" defaultValue={f.q} placeholder={c.search} maxLength={80}
          className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none" />
        <label htmlFor="world-loc" className="sr-only">{c.locPlaceholder}</label>
        <input id="world-loc" name="loc" defaultValue={f.loc ?? ""} placeholder={c.locPlaceholder} maxLength={60}
          className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none sm:max-w-[14rem]" />
        {(["mode", "country", "area", "region", "visa", "salary", "days"] as const).map((k) => (current[k] ? <input key={k} type="hidden" name={k} value={current[k]} /> : null))}
        <button type="submit" className="shrink-0 rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">{c.searchButton}</button>
      </form>
      <nav aria-label={c.filters} className="mt-8">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
          <FilterMenu label={c.mode} closeLabel={c.close} items={[
            ...(f.mode ? [{ href: path({ mode: null }), label: c.all }] : []),
            ...WORK_MODES.map((v) => ({ href: path({ mode: v }), label: c.modes[v], count: counts.mode[v] ?? 0, active: f.mode === v })),
          ]} />
          <FilterMenu label={c.country} closeLabel={c.close} items={[
            ...(f.country ? [{ href: path({ country: null }), label: c.all }] : []),
            ...counts.country.map((x, i) => ({ href: countryHref(x.code, x.n), label: names[i] ?? x.code, count: x.n, active: f.country === x.code })),
            ...(hubsOn ? [{ href: COUNTRIES_INDEX, label: `${geoHubCopy(locale).countriesTitle} →` }] : []),
          ]} />
          <FilterMenu label={c.area} closeLabel={c.close} items={[
            ...(f.area ? [{ href: path({ area: null }), label: c.all }] : []),
            ...TECH_AREAS.map((v) => ({ href: path({ area: v }), label: c.areas[v], count: counts.area[v] ?? 0, active: f.area === v })),
          ]} />
          <FilterMenu label={c.region} closeLabel={c.close} items={[
            ...(f.region ? [{ href: path({ region: null }), label: c.all }] : []),
            ...TECH_REGIONS.map((v) => ({ href: path({ region: v }), label: c.regions[v], count: counts.region[v] ?? 0, active: f.region === v })),
          ]} />
          {/* Offered only while open roles say they sponsor (QA final F-17); an active filter can always be cleared. */}
          {(counts.visa > 0 || f.visa) && (
            <FilterMenu label={v.filter} closeLabel={c.close} items={[
              ...(f.visa ? [{ href: path({ visa: null }), label: c.all }] : []),
              { href: path({ visa: "yes" }), label: v.filterYes, count: counts.visa, active: f.visa === "yes" },
            ]} />
          )}
          <FilterMenu label={fc.salary} closeLabel={c.close} items={[
            ...(f.salary ? [{ href: path({ salary: null }), label: c.all }] : []),
            { href: path({ salary: "1" }), label: fc.salaryShown, count: counts.salary, active: !!f.salary },
          ]} />
          <FilterMenu label={fc.days} closeLabel={c.close} items={[
            ...(f.days ? [{ href: path({ days: null }), label: c.all }] : []),
            ...OFFICE_DAY_BUCKETS.map((b) => ({ href: path({ days: b }), label: fc.dayBuckets[b], count: counts.days[b], active: f.days === b })),
          ]} />
        </div>
      </nav>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="text-text-muted" role="status">{busy ? "" : data.capped ? c.results(data.total).replace(/\d[\d.,\s]*/, (m) => `${m.trim()}+ `) : c.results(data.total)}</span>
        {filtered && <a href={worldListPath(locale)} className="font-semibold text-accent-strong hover:underline">{c.clear}</a>}
      </div>
      {busy ? <p className="mt-16 text-center text-text-muted" role="status">{BUSY[locale] ?? BUSY.en}</p> : data.jobs.length === 0 ? <p className="mt-16 text-center text-text-muted">{c.none}</p> : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
        </div>
      )}
      {/* Partner roles under a search only (a query, a place or a country), loaded in the browser; never on the plain list. */}
      {(f.q || f.loc || f.country) && <PartnerJobs q={f.q} loc={f.loc ?? ""} country={f.country ?? ""} locale={locale} />}
      {visaHubs.length > 0 && (
        <nav aria-label={v.byCountry} className="mt-10 text-sm">
          <h2 className="font-semibold text-text">{v.byCountry}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {visaHubs.map((x) => (
              <li key={x.code}><Link href={visaHubPath(x.code)} className="text-accent-strong hover:underline">{countryName(x.code, locale)} ({x.n})</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <Pagination locale={locale} page={p} totalPages={data.totalPages} hrefFor={(n) => path({ page: n })} />
      <ListFaq title={c.faqTitle} faq={faq} />
    </Container>
  );
}
