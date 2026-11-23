import { countriesFromNames } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, salaryText, str, strList, toIso } from "../text";
import type { FetchContext, MarketJob, SourceDescriptor } from "../types";
import { makeJob, mapSafe } from "./build";

export const SOURCE: SourceDescriptor = {
  id: "himalayas",
  name: "Himalayas",
  url: "https://himalayas.app",
  termsNote:
    "Himalayas API docs (himalayas.app/docs/remote-jobs-api): no key needed; show a visible Himalayas source credit; every Apply action must use the API's applicationLink; do not pass jobs on to other job boards, aggregators, Google Jobs or LinkedIn; applies to commercial use. Cached 30 min to stay inside the shared public allowance.",
};

const TTL_MS = 30 * 60 * 1000;
const BROWSE_PAGES = 2;
const SEARCH_TERMS = 3;

function parseJobs(data: unknown): MarketJob[] {
  const jobs = isRecord(data) ? asArray(data.jobs) : [];
  return mapSafe(jobs, (raw) => {
    if (!isRecord(raw)) return null;
    const url = str(raw.guid);
    const restrictions = strList(raw.locationRestrictions);
    return makeJob({
      source: SOURCE.id,
      externalId: url.replace(/^https?:\/\/himalayas\.app\//, ""),
      title: str(raw.title),
      company: str(raw.companyName),
      url,
      applyUrl: str(raw.applicationLink) || undefined,
      location: restrictions.join(", "),
      remote: true,
      // An empty list is not proof of "anywhere": treat it as unknown.
      countries: restrictions.length > 0 ? countriesFromNames(restrictions) : [],
      postedAt: toIso(raw.pubDate),
      descriptionHtml: str(raw.description) || str(raw.excerpt),
      tags: strList(raw.categories),
      salary: salaryText(raw.minSalary, raw.maxSalary, raw.currency, raw.salaryPeriod),
      attribution: { name: "Himalayas", url },
    });
  });
}

/** Newest jobs (browse feed, cursor paging) plus a search for the person's role words when given. */
export async function fetchHimalayas(ctx: FetchContext = {}): Promise<MarketJob[]> {
  const out: MarketJob[] = [];
  let cursor = "";
  for (let page = 0; page < BROWSE_PAGES; page++) {
    const data = await cachedJson(`https://himalayas.app/jobs/api?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, TTL_MS);
    out.push(...parseJobs(data));
    cursor = isRecord(data) ? str(data.nextCursor) : "";
    if (!cursor) break;
  }
  for (const term of (ctx.keywords ?? []).slice(0, SEARCH_TERMS)) {
    try {
      out.push(...parseJobs(await cachedJson(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(term)}`, TTL_MS)));
    } catch {
      /* one search failing keeps the rest */
    }
  }
  return out;
}
