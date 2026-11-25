import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { localizedPath } from "@/lib/seo";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { listTechJobs } from "@/lib/tech-jobs/queries";
import { TECH_LIST, techListPath } from "@/lib/tech-jobs/paths";
import { TECH_LIST_INDEXED, techCopy } from "@/lib/tech-jobs/copy";
import { TECH_AREAS, TECH_REGIONS } from "@/lib/tech-jobs/classify";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; page?: string; area?: string; region?: string }> };

/** The card already says "Remote": keep only the place ("Remote - Canada" → "Canada"; a bare "Remote" → "Global"). */
const placeOnly = (location: string) => {
  let s = location.trim();
  const paren = /^(fully\s+)?remote\s*\(([^)]*)\)$/i.exec(s);
  if (paren) s = paren[2];
  s = s.replace(/^(fully\s+)?remote\b\s*[-–—,:/|]*\s*/i, "").replace(/\s*[-–—,/|]\s*remote$/i, "").trim();
  return s || "Global";
};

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
    description: c.listIntro,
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
  const data = await listTechJobs({ q, area, region }, p);
  if (p > data.totalPages) notFound();
  const href = (over: { page?: number; area?: string | null; region?: string | null }) => {
    const next = { q, area: over.area === undefined ? area : over.area ?? undefined, region: over.region === undefined ? region : over.region ?? undefined, page: over.page ?? 1 };
    const qs = new URLSearchParams({ ...(next.q && { q: next.q }), ...(next.area && { area: next.area }), ...(next.region && { region: next.region }), ...(next.page > 1 && { page: String(next.page) }) });
    return `${techListPath(locale)}${qs.size ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-xs font-medium ${on ? "border-accent bg-accent-soft text-accent-strong" : "border-line text-text-muted hover:border-accent/50 hover:text-text"}`;
  const chipRow = (label: string, current: string | undefined, values: readonly string[], names: Record<string, string>, key: "area" | "region") => (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm text-text-muted">{label}:</span>
      <a href={href({ [key]: null })} aria-current={!current ? "true" : undefined} className={chip(!current)}>{c.all}</a>
      {values.map((v) => <a key={v} href={href({ [key]: v })} aria-current={current === v ? "true" : undefined} className={chip(current === v)}>{names[v]}</a>)}
    </div>
  );
  return (
    <Container className="py-14 sm:py-20">
      <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{c.badge}</span>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{c.listTitle}</h1>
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
      <div className="mt-8 grid gap-3">
        {chipRow(c.area, area, TECH_AREAS, c.areas, "area")}
        {chipRow(c.region, region, TECH_REGIONS, c.regions, "region")}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="text-text-muted" role="status">{c.results(data.total)}</span>
        {(q || area || region) && <a href={techListPath(locale)} className="font-semibold text-accent-strong hover:underline">{c.clear}</a>}
      </div>
      {data.jobs.length === 0 ? <p className="mt-16 text-center text-text-muted">{c.none}</p> : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.jobs.map((j) => (
            <JobCard key={j.id} job={{
              slug: j.slug, href: `${TECH_LIST}/${j.slug}`, company: j.company, location: placeOnly(j.location), remote: true,
              salaryMin: null, salaryMax: null, salaryCurrency: "USD", title: j.title, summary: j.summary,
              verifiedAt: j.lastSeenAt, saveable: false,
            }} />
          ))}
        </div>
      )}
      {data.totalPages > 1 && (
        <nav aria-label={c.page(p, data.totalPages)} className="mt-12 flex items-center justify-between text-sm">
          {p > 1 ? <a href={href({ page: p - 1 })} rel="prev" className="font-medium text-text-muted hover:text-text">← {c.prev}</a> : <span />}
          <span className="text-text-muted">{c.page(p, data.totalPages)}</span>
          {p < data.totalPages ? <a href={href({ page: p + 1 })} rel="next" className="font-medium text-text-muted hover:text-text">{c.next} →</a> : <span />}
        </nav>
      )}
    </Container>
  );
}
