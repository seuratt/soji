import { prisma } from "@/lib/prisma";
import { readAdRequirements } from "./eligibility";
import { classifyTitle } from "@/lib/job-taxonomy";
import { countryList } from "@/lib/tech-jobs/queries";


/** Tech & Startups roles in the App jobs list (audit 2026-11-25, step 3). Same list, same rules as the SOJI roles. */
const TECH_PREFIX = "tech:";
const SLUG = /^[a-z0-9][a-z0-9-]{0,185}$/;

export const techRowSlug = (slug: string) => TECH_PREFIX + slug;
export function parseTechRowSlug(rowSlug: string): string | null {
  if (!rowSlug.startsWith(TECH_PREFIX)) return null;
  const slug = rowSlug.slice(TECH_PREFIX.length);
  return SLUG.test(slug) ? slug : null;
}

const EN = new Intl.DisplayNames(["en"], { type: "region" });
/** Stored countries (["worldwide"], ISO codes, or [] when the posting does not say) as the location text the shared rules read. */
export function techLocation(countries: string[]): string {
  if (countries.includes("worldwide")) return "Worldwide";
  return countries.map((c) => EN.of(c) ?? c).join(", ");
}

export type TechRow = Awaited<ReturnType<typeof loadTechRows>>[number];

/**
 * Open roles read from MySQL, shaped like a SOJI job for the shared match engine (title, categories, location) and the list.
 * `regions`: the person's regions plus WW; "" (posting names no country) is kept because it may still fit.
 */
export async function loadTechRows(opts: { regions: string[] | null; take: number }) {
  const where = {
    closedAt: null,
    ...(opts.regions ? { OR: [...opts.regions.map((r) => ({ regions: { contains: `,${r},` } })), { regions: "" }] } : {}),
  };
  const rows = await prisma.techJob.findMany({
    where,
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
    take: opts.take,
    select: { id: true, slug: true, company: true, title: true, location: true, countries: true, postedAt: true, firstSeenAt: true, description: true, salary: true, facts: true },
  });
  return rows.map((r) => {
    const countries = countryList(r.countries);
    return {
      id: r.id,
      slug: r.slug,
      rowSlug: techRowSlug(r.slug),
      company: r.company,
      title: r.title,
      salaryText: r.salary,
      createdAt: (r.postedAt ?? r.firstSeenAt).toISOString(),
      // MatchJob shape for matchJobs / canApply.
      location: techLocation(countries),
      countryScopeKnown: countries.length > 0,
      remote: true,
      contractType: "full_time",
      salaryMin: null,
      salaryMax: null,
      categories: classifyTitle(r.title).map((c) => c.slug),
      languages: [] as string[],
      translation: { title: r.title, description: r.description.slice(0, 4000) },
      enTitle: r.title,
      meta: null,
      adRequirements: readAdRequirements(r.description),
      /** APP-547 structured facts (read with readFacts). */
      facts: r.facts as unknown,
      /** APP-553 · stored countries (["worldwide"], ISO codes or []) for the filters and the visa state. */
      countries,
    };
  });
}
