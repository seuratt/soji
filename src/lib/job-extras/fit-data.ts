import { storedCodesOf } from "@/lib/location";
import { worldJobGeo } from "@/lib/geo/job-geo";
import { prisma } from "@/lib/prisma";
import { publicJobWhere } from "@/lib/jobs";
import { classifyTitle } from "@/lib/job-taxonomy";
import { memoizeAsync } from "@/lib/memo";
import { regionsOf, type TechArea } from "@/lib/tech-jobs/classify";
import { wdb, worldEnabled } from "@/lib/world/db";
import { aiScope, codesScope, techDetailScope, visitorVerdict, type ApplyScope } from "./apply-scope";
import { AREA_TO_FIELDS, pickSimilar, sectionPath, type JobSection, type SimilarCandidate } from "./similar";

/**
 * Server side of the personalised "Can I apply?" part (SEO-11), answered by /api/jobs/fit. The visitor's country comes in
 * as an argument (read from the CDN header by the route) and is never stored or logged here. Candidate lists are kept in
 * memory for a few minutes so a page view does not cost a full read of the jobs table.
 */
const TTL = 10 * 60_000;

/** Slim list of public AI jobs per page language (title in that language, fields from the English title). */
const aiLists = new Map<string, () => Promise<SimilarCandidate[]>>();
function aiCandidates(locale: string) {
  let get = aiLists.get(locale);
  if (!get) {
    get = memoizeAsync(async () => {
      const rows = await prisma.job.findMany({
        where: publicJobWhere(),
        select: { slug: true, company: true, location: true, remote: true, translations: { where: { locale: { in: [...new Set([locale, "en"])] } }, select: { locale: true, title: true } } },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      });
      return rows.map((r) => {
        const en = r.translations.find((t) => t.locale === "en")?.title ?? r.translations[0]?.title ?? r.slug;
        const title = r.translations.find((t) => t.locale === locale)?.title ?? en;
        return { section: "ai" as const, slug: r.slug, title, company: r.company, areas: classifyTitle(en).map((c) => c.slug), scope: aiScope(r) };
      });
    }, TTL);
    aiLists.set(locale, get);
  }
  return get();
}

/** Small time-boxed cache for the per-area/per-country section queries (capped so it cannot grow without end). */
const sectionCache = new Map<string, { at: number; value: Promise<SimilarCandidate[]> }>();
function cached(key: string, build: () => Promise<SimilarCandidate[]>) {
  const hit = sectionCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  if (sectionCache.size > 500) sectionCache.clear();
  const value = build();
  sectionCache.set(key, { at: Date.now(), value });
  value.catch(() => sectionCache.delete(key));
  return value;
}

/** Newest open Tech & Startups roles of one area that accept the country (worldwide ones included). */
function techCandidates(area: string, country: string) {
  return cached(`tech:${area}:${country}`, async () => {
    const region = regionsOf([country]);
    const rows = await prisma.techJob.findMany({
      where: { closedAt: null, area, OR: [{ regions: { contains: ",WW," } }, ...(region ? [{ regions: { contains: region } }] : [])] },
      select: { slug: true, title: true, company: true, area: true, countries: true },
      orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
      take: 40,
    });
    return rows.map((r) => ({ section: "tech" as const, slug: r.slug, title: r.title, company: r.company, areas: [r.area], scope: codesScope(r.countries) }));
  });
}

/** Newest open Worldwide roles with their own page (hybrid/on-site) of one area in that country. */
function worldCandidates(area: string, country: string) {
  return cached(`world:${area}:${country}`, async () => {
    if (!worldEnabled()) return [];
    const rows = await wdb().worldJob.findMany({
      where: { closedAt: null, techSlug: null, area, country: { in: storedCodesOf(country) } },
      select: { slug: true, title: true, company: true, area: true, countries: true },
      orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
      take: 20,
    });
    return rows.map((r) => ({ section: "world" as const, slug: r.slug, title: r.title, company: r.company, areas: [r.area], scope: codesScope(r.countries) }));
  });
}

export type FitResult = {
  verdict: "yes" | "no" | null;
  similar: { section: JobSection; path: string; title: string; company: string }[];
};

/** Verdict for one role and the similar roles open to `country`; null when the role is unknown or closed. */
export async function jobFit(section: JobSection, slug: string, locale: string, country: string): Promise<FitResult | null> {
  let scope: ApplyScope;
  let areas: string[];
  let aiFields: string[];
  const ai = await aiCandidates(locale);
  if (section === "ai") {
    const self = ai.find((j) => j.slug === slug);
    if (!self) return null;
    scope = self.scope;
    areas = self.areas;
    aiFields = self.areas;
  } else if (section === "tech") {
    const row = await prisma.techJob.findUnique({ where: { slug }, select: { countries: true, area: true, closedAt: true, description: true } });
    if (!row || row.closedAt) return null;
    scope = techDetailScope(row.countries, row.description);
    areas = [row.area];
    aiFields = AREA_TO_FIELDS[row.area as TechArea] ?? [];
  } else {
    if (!worldEnabled()) return null;
    const row = await wdb().worldJob.findUnique({ where: { slug }, select: { countries: true, country: true, location: true, area: true, closedAt: true, workMode: true } });
    if (!row || row.closedAt) return null;
    // Hybrid/on-site: the country is where the office is, not an eligibility list, so no yes/no (similar roles there still help).
    // Remote: countries read again from the location text until the stored codes are repaired ("VA; MD; Bowie" is the US).
    scope = row.workMode === "remote" ? codesScope(worldJobGeo(row).codes) : ({ kind: "unknown" } as const);
    areas = [row.area];
    aiFields = AREA_TO_FIELDS[row.area as TechArea] ?? [];
  }

  // "other" is the leftover bucket of the Tech/Worldwide classifier, not an area: roles there are not similar to each other.
  if (section !== "ai" && areas[0] === "other") areas = [];
  const own = !areas.length ? [] : section === "tech" ? await techCandidates(areas[0], country) : section === "world" ? await worldCandidates(areas[0], country).catch(() => []) : [];
  const picked = pickSimilar([...own, ...ai], { section, slug, areas, aiFields, country });
  return {
    verdict: visitorVerdict(scope, country),
    similar: picked.map((c) => ({ section: c.section, path: sectionPath(c.section, c.slug), title: c.title, company: c.company })),
  };
}
