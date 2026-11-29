import { cache } from "react";
import { getActiveJobs } from "./jobs";
import { getArticleBySlug, getPublishedArticles } from "./articles";
import { computePayIndex } from "./pay-index";
import { eligibility } from "./job-facets";
import { platformFacts } from "./platform-facts";
import { vsFacts, vsPlatformsOf } from "./vs-facts";
import { processFor } from "./platform-process";
import { articleForCompare, compareForArticle, parsePair } from "./compare";

/** Data of one comparison page (SEO-20), from one read of the open jobs, memoised per request. */
export const getCompareData = cache(async (pair: string, locale: string) => {
  const parsed = parsePair(pair);
  if (!parsed) return null;
  const [jobs, articles] = await Promise.all([getActiveJobs(locale), getPublishedArticles(locale)]);
  const index = computePayIndex(jobs, locale);
  const facts = vsFacts(
    parsed.platforms,
    jobs.map((j) => ({ company: j.company, remote: j.remote, worldwide: eligibility(j).worldwide })),
    index,
  );
  const sides = parsed.platforms.map((p, i) => ({
    platform: p,
    vs: facts[i],
    countries: p.company ? platformFacts(jobs, p.company, locale, 3).countries : [],
    process: processFor(p.id),
  }));
  // The editorial text of the article that moved here (308), shown as a section; other "X vs Y" guides are linked.
  const movedSlug = articleForCompare(parsed.canonical);
  const moved = movedSlug ? await getArticleBySlug(movedSlug, locale) : null;
  const ids = parsed.platforms.map((p) => p.id).sort().join(",");
  const guides = articles.filter((a) => !compareForArticle(a.slug) && vsPlatformsOf(a.slug).map((p) => p.id).sort().join(",") === ids);
  return { parsed, sides, moved: moved?.published ? moved : null, guides, lastUpdated: index.lastUpdated };
});
