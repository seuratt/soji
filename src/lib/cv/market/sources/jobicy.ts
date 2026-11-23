import { countriesFromLocation } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, salaryText, str, strList, toIso } from "../text";
import type { MarketJob, SourceDescriptor } from "../types";
import { makeJob, mapSafe } from "./build";

export const SOURCE: SourceDescriptor = {
  id: "jobicy",
  name: "Jobicy",
  url: "https://jobicy.com",
  termsNote:
    "Jobicy API docs (jobi.cy/apidocs): free for commercial use without a key; clearly credit Jobicy with a direct link; apply links must go to the original Jobicy job page; do not present listings as your own; start an automated pass at most once an hour (cached here for 1h); listings are the last 7 days.",
};

const TTL_MS = 60 * 60 * 1000;

export async function fetchJobicy(): Promise<MarketJob[]> {
  const data = await cachedJson("https://jobicy.com/api/v2/remote-jobs?count=100", TTL_MS);
  const jobs = isRecord(data) ? asArray(data.jobs) : [];
  return mapSafe(jobs, (raw) => {
    if (!isRecord(raw)) return null;
    const url = str(raw.url);
    const location = str(raw.jobGeo).replace(/\s*,\s*/g, ", ");
    return makeJob({
      source: SOURCE.id,
      externalId: str(raw.id),
      title: str(raw.jobTitle),
      company: str(raw.companyName),
      url,
      location,
      remote: true,
      countries: countriesFromLocation(location),
      postedAt: toIso(raw.pubDate),
      descriptionHtml: str(raw.jobDescription) || str(raw.jobExcerpt),
      tags: [...strList(raw.jobIndustry), ...strList(raw.jobType)],
      salary: salaryText(raw.salaryMin, raw.salaryMax, raw.salaryCurrency, raw.salaryPeriod),
      attribution: { name: "Jobicy", url },
    });
  });
}
