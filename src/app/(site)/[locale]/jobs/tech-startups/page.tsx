import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { FilterMenu } from "@/components/filter-menu";
import { Pagination } from "@/components/pagination";
import { UpdatedLine } from "@/components/updated-line";
import { ListFaq } from "@/components/list-faq";
import { collectionPageJsonLd, faqPageJsonLd, techListFaq } from "@/lib/list-schema";
import { formatDate } from "@/lib/utils";
import { jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { HIGHLIGHT_REGIONS, listHighlightedTechJobs, listTechJobs, techFacetCounts, techLastChecked, TECH_PAGE_SIZE } from "@/lib/tech-jobs/queries";
import { TECH_LIST, techListPath } from "@/lib/tech-jobs/paths";
import { TECH_LIST_INDEXED, techCopy, techCopyLocale } from "@/lib/tech-jobs/copy";
import { TECH_AREAS, TECH_REGIONS } from "@/lib/tech-jobs/classify";
import { placeOnly } from "@/lib/tech-jobs/text";
import { Link } from "@/i18n/navigation";
import { CITY_MIN_ROLES, cityCounts, cityHubPath, cityName } from "@/lib/tech-jobs/cities";
import { cityCopy } from "@/lib/tech-jobs/city-copy";
import { worldEnabled } from "@/lib/world/db";
import { VisitorMark } from "@/components/visitor-mark";
import { visitorToken } from "@/lib/bot-gate";
import { listRoleItems, rolePagesNoindex } from "@/lib/role-pages-noindex";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; page?: string; area?: string; region?: string }> };

type CardJob = { id: string; slug: string; company: string; location: string; title: string; summary: string; lastSeenAt: Date };
const card = (j: CardJob) => ({
  slug: j.slug, href: `${TECH_LIST}/${j.slug}`, company: j.company, location: placeOnly(j.location), remote: true,
  salaryMin: null, salaryMax: null, salaryCurrency: "USD", title: j.title, summary: j.summary,
  verifiedAt: j.lastSeenAt, saveable: false,
});

const pageOf = (raw?: string) => Math.max(1, Math.min(500, Number.parseInt(raw ?? "1", 10) || 1));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { q, page, area, region } = await searchParams;
  const c = techCopy(locale);
  // Indexed: the App's three languages, first and later pages, never a search or a filter (spec §9).
  const index = TECH_LIST_INDEXED.includes(locale) && !q && !area && !region;
  const p = pageOf(page);
  return {
    title: p > 1 ? `${c.listMetaTitle} · ${p}` : c.listMetaTitle,
    description: c.listMetaDescription,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      canonical: `${localizedPath(locale, TECH_LIST.slice(1))}${p > 1 ? `?page=${p}` : ""}`,
      languages: p > 1 ? undefined : Object.fromEntries([...TECH_LIST_INDEXED.map((l) => [l, localizedPath(l, TECH_LIST.slice(1))]), ["x-default", localizedPath("en", TECH_LIST.slice(1))]]),
    },
  };
}

export default async function TechJobsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!(await getTechSettings()).publicOn) notFound();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const area = (TECH_AREAS as readonly string[]).includes(sp.area ?? "") ? sp.area : undefined;
  const region = (TECH_REGIONS as readonly string[]).includes(sp.region ?? "") ? sp.region : undefined;
  const p = pageOf(sp.page);
  const c = techCopy(locale);
  // Traffic plan P1: on the unfiltered first page, roles open beyond the US come first in their own block.
  const showHighlight = p === 1 && !q && !area && !region;
  const [data, counts, highlighted, checked] = await Promise.all([
    listTechJobs({ q, area, region }, p), techFacetCounts(), showHighlight ? listHighlightedTechJobs(6) : Promise.resolve([]), techLastChecked(),
  ]);
  if (p > data.totalPages) notFound();
  // City hubs (SEO-24) live on the Worldwide database: without it the list simply shows no city links.
  const cities = worldEnabled() ? (await cityCounts().catch(() => [])).filter((x) => x.n >= CITY_MIN_ROLES) : [];
  const href = (over: { page?: number; area?: string | null; region?: string | null }) => {
    const next = { q, area: over.area === undefined ? area : over.area ?? undefined, region: over.region === undefined ? region : over.region ?? undefined, page: over.page ?? 1 };
    const qs = new URLSearchParams({ ...(next.q && { q: next.q }), ...(next.area && { area: next.area }), ...(next.region && { region: next.region }), ...(next.page > 1 && { page: String(next.page) }) });
    return `${techListPath(locale)}${qs.size ? `?${qs}` : ""}`;
  };
  /** Same URL without the locale prefix, for the shared Link-based menus and pagination. */
  const path = (over: Parameters<typeof href>[0]) => href(over).replace(/^\/(pt|es|fr|de|it|hi)(?=\/)/, "");
  // SEO-09: structured data only where the list is indexed (EN/PT/ES, no search or filter); the FAQ on page 1 of the plain list.
  const plain = !q && !area && !region;
  const indexed = plain && TECH_LIST_INDEXED.includes(locale);
  const faq = plain && p === 1 ? techListFaq(c, { total: data.total, checked: checked ? formatDate(checked, techCopyLocale(locale)) : null, region: counts.region }, techCopyLocale(locale)) : [];
  const jsonLd = indexed
    ? [
        collectionPageJsonLd({
          name: c.listTitle, url: `${localizedUrl(locale, TECH_LIST.slice(1))}${p > 1 ? `?page=${p}` : ""}`, total: data.total, page: p, pageSize: TECH_PAGE_SIZE, dateModified: checked,
          // Role pages are indexed in English only, so the list points to the English URLs; none while the switch
          // role_pages_noindex is on (plan 2026-12-14, phase 1).
          items: listRoleItems(() => data.jobs.map((j) => ({ url: localizedUrl("en", `${TECH_LIST.slice(1)}/${j.slug}`), name: `${j.title} · ${j.company}` })), await rolePagesNoindex()),
        }),
        ...(faq.length ? [faqPageJsonLd(faq)] : []),
      ]
    : null;
  const mark = await visitorToken();
  return (
    <Container className="py-14 sm:py-20">
      <VisitorMark token={mark} />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />}
      <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{c.badge}</span>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{c.listTitle}</h1>
      <UpdatedLine locale={locale} date={checked} />
      <p className="mt-3 max-w-2xl text-text-muted">{c.listIntro}</p>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">{c.listHow}</p>
      <form method="get" action={techListPath(locale)} className="mt-8 flex max-w-lg gap-2.5" role="search">
        <label htmlFor="tech-q" className="sr-only">{c.search}</label>
        <input id="tech-q" name="q" defaultValue={q} placeholder={c.search} maxLength={80}
          className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none" />
        {area && <input type="hidden" name="area" value={area} />}
        {region && <input type="hidden" name="region" value={region} />}
        <button type="submit" className="shrink-0 rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">{c.searchButton}</button>
      </form>
      <nav aria-label={c.filters} className="mt-8">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
          <FilterMenu label={c.area} closeLabel={c.close} items={[
            ...(area ? [{ href: path({ area: null }), label: c.all }] : []),
            ...TECH_AREAS.map((v) => ({ href: path({ area: v }), label: c.areas[v], count: counts.area[v] ?? 0, active: area === v })),
          ]} />
          <FilterMenu label={c.region} closeLabel={c.close} items={[
            ...(region ? [{ href: path({ region: null }), label: c.all }] : []),
            ...TECH_REGIONS.map((v) => ({ href: path({ region: v }), label: c.regions[v], count: counts.region[v] ?? 0, active: region === v })),
          ]} />
        </div>
      </nav>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="text-text-muted" role="status">{c.results(data.total)}</span>
        {(q || area || region) && <a href={techListPath(locale)} className="font-semibold text-accent-strong hover:underline">{c.clear}</a>}
      </div>
      {highlighted.length > 0 && (
        <section aria-labelledby="tech-highlight" className="mt-10 rounded-3xl border border-accent/30 bg-accent-soft/40 p-5 sm:p-7">
          <h2 id="tech-highlight" className="font-display text-xl font-semibold text-text">{c.highlightTitle}</h2>
          <p className="mt-1 text-sm text-text-muted">{c.highlightBody}</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {highlighted.map((j) => <JobCard key={j.id} job={card(j)} />)}
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {HIGHLIGHT_REGIONS.filter((r) => (counts.region[r] ?? 0) > 0).map((r) => (
              <a key={r} href={href({ region: r })} className="font-semibold text-accent-strong hover:underline">{c.highlightAll(c.regions[r], counts.region[r] ?? 0)} →</a>
            ))}
          </div>
        </section>
      )}
      {data.jobs.length === 0 ? <p className="mt-16 text-center text-text-muted">{c.none}</p> : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
        </div>
      )}
      {cities.length > 0 && (
        <nav aria-label={cityCopy(locale).byCity} className="mt-10 text-sm">
          <h2 className="font-semibold text-text">{cityCopy(locale).byCity}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {cities.map((x) => (
              <li key={x.city.slug}><Link href={cityHubPath(x.city.slug)} className="text-accent-strong hover:underline">{cityName(x.city, locale)} ({x.n})</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <Pagination locale={locale} page={p} totalPages={data.totalPages} hrefFor={(n) => path({ page: n })} />
      <ListFaq title={c.faqTitle} faq={faq} />
    </Container>
  );
}
