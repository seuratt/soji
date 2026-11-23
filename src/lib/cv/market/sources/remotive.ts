import { countriesFromLocation } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, str, strList, toIso } from "../text";
import type { MarketJob, SourceDescriptor } from "../types";
import { makeJob, mapSafe } from "./build";

export const SOURCE: SourceDescriptor = {
  id: "remotive",
  name: "Remotive",
  url: "https://remotive.com",
  termsNote:
    "Remotive API terms (in the response and github.com/remotive-com/remote-jobs-api): link back to the Remotive job URL and name Remotive as the source or access is terminated; jobs are delayed 24h; do not submit jobs to third-party job sites (LinkedIn, Google Jobs...); do not use the jobs to collect signups; poll at most 4 times a day (cached here for 6h).",
};

const TTL_MS = 6 * 60 * 60 * 1000;

export async function fetchRemotive(): Promise<MarketJob[]> {
  const data = await cachedJson("https://remotive.com/api/remote-jobs", TTL_MS);
  const jobs = isRecord(data) ? asArray(data.jobs) : [];
  return mapSafe(jobs, (raw) => {
    if (!isRecord(raw)) return null;
    const url = str(raw.url);
    const location = str(raw.candidate_required_location);
    return makeJob({
      source: SOURCE.id,
      externalId: str(raw.id),
      title: str(raw.title),
      company: str(raw.company_name),
      url,
      location,
      remote: true,
      countries: countriesFromLocation(location),
      postedAt: toIso(raw.publication_date),
      descriptionHtml: str(raw.description),
      tags: [str(raw.category), ...strList(raw.tags)].filter(Boolean),
      salary: str(raw.salary) || undefined,
      attribution: { name: "Remotive", url },
    });
  });
}
