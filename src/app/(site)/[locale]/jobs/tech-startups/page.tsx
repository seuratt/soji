import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/utils";
import { localizedPath } from "@/lib/seo";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { listTechJobs } from "@/lib/tech-jobs/queries";
import { TECH_LIST, techListPath } from "@/lib/tech-jobs/paths";
import { TECH_LIST_INDEXED, techCopy } from "@/lib/tech-jobs/copy";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; page?: string }> };

const pageOf = (raw?: string) => Math.max(1, Math.min(500, Number.parseInt(raw ?? "1", 10) || 1));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { q, page } = await searchParams;
  const c = techCopy(locale);
  // Indexed: the App's three languages, first and later pages, never a search result (spec §9).
  const index = TECH_LIST_INDEXED.includes(locale) && !q;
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
  const { q = "", page } = await searchParams;
  const p = pageOf(page);
  const c = techCopy(locale);
  const data = await listTechJobs(q, p);
  if (p > data.totalPages) notFound();
  const href = (n: number) => `${techListPath(locale)}?${new URLSearchParams({ ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`;
  return (
    <Container className="pb-20 pt-10">
      <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{c.badge}</span>
      <h1 className="font-display mt-4 text-3xl font-semibold leading-tight text-text sm:text-4xl">{c.listTitle}</h1>
      <p className="mt-4 max-w-2xl text-text-muted">{c.listIntro}</p>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">{c.listHow}</p>
      <form method="get" action={techListPath(locale)} className="mt-8 flex max-w-xl gap-2" role="search">
        <label htmlFor="tech-q" className="sr-only">{c.search}</label>
        <input id="tech-q" name="q" defaultValue={q} placeholder={c.search} maxLength={80}
          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none" />
        <button type="submit" className="rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">{c.searchButton}</button>
      </form>
      <p className="mt-6 text-sm text-text-muted" role="status">{c.results(data.total)}</p>
      {data.jobs.length === 0 ? <p className="mt-6 text-text-muted">{c.none}</p> : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.jobs.map((j) => (
            <li key={j.id} className="relative flex flex-col rounded-2xl border border-surface-border bg-surface p-6 transition-colors hover:border-accent/40 hover:bg-surface-hover">
              <span className="text-[13px] font-medium uppercase tracking-wide text-text-muted">{j.company}</span>
              <Link href={`${TECH_LIST}/${j.slug}`} className="mt-1.5 text-lg font-semibold leading-snug text-text after:absolute after:inset-0 after:content-['']">{j.title}</Link>
              <span className="mt-2 line-clamp-2 text-sm text-text-muted">{j.location}</span>
              <span className="mt-auto pt-4 text-xs text-text-muted">{c.posted} {formatDate(j.postedAt ?? j.firstSeenAt, locale)}</span>
            </li>
          ))}
        </ul>
      )}
      {data.totalPages > 1 && (
        <nav aria-label={c.page(p, data.totalPages)} className="mt-10 flex items-center justify-between text-sm">
          {p > 1 ? <a href={href(p - 1)} rel="prev" className="font-medium text-text-muted hover:text-text">← {c.prev}</a> : <span />}
          <span className="text-text-muted">{c.page(p, data.totalPages)}</span>
          {p < data.totalPages ? <a href={href(p + 1)} rel="next" className="font-medium text-text-muted hover:text-text">{c.next} →</a> : <span />}
        </nav>
      )}
    </Container>
  );
}
