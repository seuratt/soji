import { companySlug } from "./job-taxonomy";
import { usd, type PayIndex } from "./pay-index";
import { platformFacts } from "./platform-facts";
import { PLATFORMS, REVIEW_SLUG, platformForSlug, type Platform } from "./platforms";
import { formatDate } from "./utils";

/**
 * "Live data on SOJI" block inside articles that already get search impressions (SEO wave 2, 2026-11-26). Only Micro1
 * and Mercor have listings on SOJI, so only their articles carry it. Map in code: article slug -> platform ids (order =
 * column order). Same numbers as /platforms and the Pay Index.
 */
export const FACT_ARTICLES: Record<string, string[]> = {
  "micro1-vs-mercor-which-platform-fits-your-profile": ["micro1", "mercor"],
  "is-micro1-legit-what-to-check-before-you-apply": ["micro1"],
  "micro1-ai-interview-real-or-fake-what-to-expect": ["micro1"],
  "is-mercor-legit-what-to-check-before-you-apply": ["mercor"],
  "how-getting-hired-on-mercor-works-step-by-step": ["mercor"],
  "how-to-pass-the-mercor-interview-and-assessment": ["mercor"],
};

/** Articles about the platforms in the running merge/control tests (until 24/12) are never changed. */
const UNDER_TEST = /alignerr|handshake|outlier|data-?annotation|prolific|remotasks/;

/** True for an article in the running merge/control tests: its content and byline stay as they are until 24/12. */
export const articleUnderTest = (slug: string) => UNDER_TEST.test(slug);

/**
 * Platforms whose live data the article shows (empty = no block). Only platforms SOJI lists roles for. Besides the mapped
 * articles, every trust ("is X legit", "X é confiável", "¿X es confiable?") article about one such platform gets the block
 * (SEO-18), in any language slug.
 */
export function factPlatformsFor(slug: string): Platform[] {
  if (articleUnderTest(slug)) return [];
  const mapped = FACT_ARTICLES[slug];
  if (!mapped) {
    const p = REVIEW_SLUG.test(slug) ? platformForSlug(slug) : null;
    return p?.company ? [p] : [];
  }
  return mapped.map((id) => PLATFORMS.find((p) => p.id === id)).filter((p): p is Platform => !!p?.company);
}

/** "n/d" = no data (same convention as /platforms), never zero pay. */
export const ND = "n/d";

type FactJob = Parameters<typeof platformFacts>[0][number];

export type FactColumn = {
  id: string;
  name: string;
  roles: number;
  median: string;
  /** Roles behind the median (Pay Index sample), or null without data. */
  sample: number | null;
  /** Middle half of listed hourly pay (Pay Index p25–p75). */
  range: string;
  worldwide: string;
  countries: string;
  lastChecked: string;
  /** Company hub on SOJI, only when it has open roles. */
  hub: string | null;
};

/** One column per platform, from platformFacts (as on /platforms) and the Pay Index platform stats. */
export function factColumns(platforms: Platform[], jobs: FactJob[], payIndex: Pick<PayIndex, "platforms">, locale: string): FactColumn[] {
  return platforms.map((p) => {
    const company = p.company!;
    const facts = platformFacts(jobs, company, locale);
    const stat = payIndex.platforms.find((x) => x.name === company)?.stat;
    const has = facts.roles > 0;
    return {
      id: p.id,
      name: p.name,
      roles: facts.roles,
      median: stat ? `${usd(stat.median)}/h` : ND,
      sample: stat ? stat.n : null,
      range: stat ? `${usd(stat.p25)}–${usd(stat.p75)}/h` : ND,
      worldwide: has ? String(facts.worldwide) : ND,
      countries: facts.countries.length ? facts.countries.map((c) => `${c.name} (${c.n})`).join(" · ") : ND,
      lastChecked: facts.lastChecked ? formatDate(facts.lastChecked, locale) : ND,
      hub: has ? `/jobs/company/${companySlug(company)}` : null,
    };
  });
}
