import { countriesFromLocation } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, salaryText, str, strList, toIso } from "../text";
import type { MarketJob, SourceDescriptor } from "../types";
import { makeJob, mapSafe } from "./build";

export const SOURCE: SourceDescriptor = {
  id: "remoteok",
  name: "Remote OK",
  url: "https://remoteok.com",
  termsNote:
    "Remote OK API terms (first element of the API response): link back, with follow and without nofollow, to the job URL on Remote OK and mention Remote OK as the source, or API access is suspended; do not use the Remote OK logo without written permission. robots.txt: search/reference use allowed, AI training not (we only show links and short excerpts to the person).",
};

const TTL_MS = 60 * 60 * 1000;

export async function fetchRemoteOk(): Promise<MarketJob[]> {
  const data = await cachedJson("https://remoteok.com/api", TTL_MS);
  // The first element is the legal notice, not a job.
  return mapSafe(asArray(data), (raw) => {
    if (!isRecord(raw) || !raw.position) return null;
    const url = str(raw.url);
    const location = str(raw.location);
    return makeJob({
      source: SOURCE.id,
      externalId: str(raw.id) || str(raw.slug),
      title: str(raw.position),
      company: str(raw.company),
      url,
      applyUrl: str(raw.apply_url) || undefined,
      location,
      remote: true,
      countries: countriesFromLocation(location),
      postedAt: toIso(raw.date) ?? toIso(raw.epoch),
      descriptionHtml: str(raw.description),
      tags: strList(raw.tags),
      salary: salaryText(raw.salary_min, raw.salary_max, "USD", "year"),
      attribution: { name: "Remote OK", url },
    });
  });
}
