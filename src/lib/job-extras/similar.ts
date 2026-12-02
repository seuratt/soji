import type { TechArea } from "@/lib/tech-jobs/classify";
import { isOpenTo, type ApplyScope } from "./apply-scope";

/**
 * "Similar roles open to {country}" (SEO-11): up to four roles in the same area that accept the visitor's country, never the
 * role itself; roles from the page's own section first, then AI jobs. This is what links Tech & Startups and Worldwide pages
 * back to the AI jobs at the core of the site.
 */
export type JobSection = "ai" | "tech" | "world";

export type SimilarCandidate = {
  section: JobSection;
  slug: string;
  title: string;
  company: string;
  /** AI jobs: field slugs; Tech & Worldwide: their single area. */
  areas: string[];
  scope: ApplyScope;
};

export const SIMILAR_MAX = 4;

/** AI fields that match a Tech/Worldwide area, for the second pass ("then AI jobs"). "other" has no counterpart. */
export const AREA_TO_FIELDS: Record<TechArea, string[]> = {
  engineering: ["software-engineering", "engineering-science", "robotics"],
  data: ["ai-ml-data-science", "data-collection-annotation", "ai-evaluator"],
  product: ["design-creative"],
  sales: ["sales-marketing"],
  operations: ["finance-accounting", "legal", "recruiting-hr", "consulting-business", "admin-support"],
  support: ["admin-support"],
  other: [],
};

export function pickSimilar(
  candidates: SimilarCandidate[],
  opts: { section: JobSection; slug: string; areas: string[]; aiFields: string[]; country: string; limit?: number },
): SimilarCandidate[] {
  const limit = opts.limit ?? SIMILAR_MAX;
  const out: SimilarCandidate[] = [];
  const seen = new Set<string>([`${opts.section}:${opts.slug}`]);
  const pass = (section: JobSection, areas: string[]) => {
    if (!areas.length) return;
    for (const c of candidates) {
      if (out.length >= limit) return;
      const key = `${c.section}:${c.slug}`;
      if (c.section !== section || seen.has(key)) continue;
      if (!c.areas.some((a) => areas.includes(a)) || !isOpenTo(c.scope, opts.country)) continue;
      seen.add(key);
      out.push(c);
    }
  };
  pass(opts.section, opts.areas);
  if (opts.section !== "ai") pass("ai", opts.aiFields);
  return out;
}

/** Unprefixed public path of a role (the client adds the language prefix). */
export function sectionPath(section: JobSection, slug: string) {
  if (section === "tech") return `/jobs/tech-startups/${slug}`;
  if (section === "world") return `/jobs/worldwide/${slug}`;
  return `/jobs/${slug}`;
}
