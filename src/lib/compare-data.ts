import { cache } from "react";
import { getSlimActiveJobs } from "./jobs";
import { getArticleBySlug, getPublishedArticles } from "./articles";
import { computePayIndex } from "./pay-index";
import { eligibility } from "./job-facets";
import { platformFacts } from "./platform-facts";
import { vsFacts, vsPlatformsOf } from "./vs-facts";
import { processFor } from "./platform-process";
import { articleForCompare, compareForArticle, fixEditorial, parsePair } from "./compare";
import type { Platform } from "./platforms";

type ActiveJob = Awaited<ReturnType<typeof getSlimActiveJobs>>[number];

/** One column per platform: roles, Pay Index median/n (vsFacts), countries named most and the sourced process facts. */
export function compareSides(platforms: Platform[], jobs: ActiveJob[], index: ReturnType<typeof computePayIndex>, locale: string) {
  const facts = vsFacts(
    platforms,
    jobs.map((j) => ({ company: j.company, remote: j.remote, worldwide: eligibility(j).worldwide })),
    index,
  );
  return platforms.map((p, i) => ({
    platform: p,
    vs: facts[i],
    countries: p.company ? platformFacts(jobs, p.company, locale, 3).countries : [],
    process: processFor(p.id),
  }));
}

export type CompareSideData = ReturnType<typeof compareSides>[number];

/** Columns for any 2–3 platforms (the compare-platforms tool, SEO-29), from the same data as the comparison pages. */
export async function getSidesFor(platforms: Platform[], locale: string) {
  const jobs = await getSlimActiveJobs(locale);
  const index = computePayIndex(jobs, locale);
  return { sides: compareSides(platforms, jobs, index, locale), lastUpdated: index.lastUpdated };
}

/** Data of one comparison page (SEO-20), from one read of the open jobs, memoised per request. */
export const getCompareData = cache(async (pair: string, locale: string) => {
  const parsed = parsePair(pair);
  if (!parsed) return null;
  const [jobs, articles] = await Promise.all([getSlimActiveJobs(locale), getPublishedArticles(locale)]);
  const index = computePayIndex(jobs, locale);
  const sides = compareSides(parsed.platforms, jobs, index, locale);
  // The editorial text of the article that moved here (308), shown as a section; other "X vs Y" guides are linked.
  const movedSlug = articleForCompare(parsed.canonical);
  const moved = movedSlug ? await getArticleBySlug(movedSlug, locale) : null;
  // Only in a language the article is written in (no English text on FR/DE/IT/HI pages), with its sourced-fact corrections
  // (QA final F-6).
  const tr = moved?.published && moved.translation?.locale === locale ? moved.translation : null;
  const editorial = tr?.content ? { title: tr.title, content: fixEditorial(movedSlug!, tr.content) } : null;
  const ids = parsed.platforms.map((p) => p.id).sort().join(",");
  const guides = articles.filter((a) => !compareForArticle(a.slug) && vsPlatformsOf(a.slug).map((p) => p.id).sort().join(",") === ids);
  return { parsed, sides, editorial, guides, lastUpdated: index.lastUpdated };
});
