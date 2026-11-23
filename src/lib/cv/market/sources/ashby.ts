import { countriesFromLocation, mergeCountries } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, str, toIso } from "../text";
import type { MarketJob, SourceDescriptor, FetchContext, Workplace } from "../types";
import { makeJob, mapSafe } from "./build";
import { ASHBY_BOARDS, companyName } from "./ats-companies";

export const SOURCE: SourceDescriptor = {
  id: "ashby",
  name: "Ashby job boards",
  url: "https://jobs.ashbyhq.com",
  termsNote:
    "Ashby Job Postings API (developers.ashbyhq.com/docs/public-job-posting-api): unauthenticated, meant for populating a careers page; no attribution or rate limit stated. We credit the employer, link to its own posting, send one request per second, and cache 30 min.",
};

const TTL_MS = 30 * 60 * 1000;

function secondaryCountries(raw: Record<string, unknown>): (string[] | "worldwide")[] {
  return asArray(raw.secondaryLocations).flatMap((s) => {
    if (!isRecord(s)) return [];
    const addr = isRecord(s.address) && isRecord(s.address.postalAddress) ? str(s.address.postalAddress.addressCountry) : "";
    return [countriesFromLocation(addr || str(s.location))];
  });
}

function primaryCountry(raw: Record<string, unknown>): string {
  return isRecord(raw.address) && isRecord(raw.address.postalAddress) ? str(raw.address.postalAddress.addressCountry) : "";
}

export function parseAshby(board: string, data: unknown, types: Workplace[] = ["remote"]): MarketJob[] {
  return mapSafe(isRecord(data) ? asArray(data.jobs) : [], (raw) => {
    if (!isRecord(raw)) return null;
    // isRemote is also true for hybrid roles: only workplaceType says fully remote.
    const kind = str(raw.workplaceType).toLowerCase();
    const workplace: Workplace | null = kind === "remote" ? "remote" : kind === "hybrid" ? "hybrid" : kind === "onsite" || kind === "on-site" ? "onsite" : null;
    if (!workplace || !types.includes(workplace) || raw.isListed === false) return null;
    const location = str(raw.location);
    const fromText = countriesFromLocation(location);
    // A bare "Remote": the posting address is the next best evidence.
    const base = Array.isArray(fromText) && fromText.length === 0 ? countriesFromLocation(primaryCountry(raw)) : fromText;
    const url = str(raw.jobUrl);
    return makeJob({
      source: SOURCE.id,
      externalId: `${board}:${str(raw.id)}`,
      title: str(raw.title),
      company: companyName(board),
      url,
      applyUrl: str(raw.applyUrl) || undefined,
      location,
      remote: workplace === "remote",
      workplace,
      countries: mergeCountries([base, ...secondaryCountries(raw)]),
      postedAt: toIso(raw.publishedAt),
      descriptionHtml: str(raw.descriptionHtml) || str(raw.descriptionPlain),
      tags: [str(raw.department), str(raw.team), str(raw.employmentType)].filter(Boolean),
      attribution: { name: companyName(board), url },
    });
  });
}

async function fetchBoard(board: string, types?: Workplace[]): Promise<MarketJob[]> {
  try {
    return parseAshby(board, await cachedJson(`https://api.ashbyhq.com/posting-api/job-board/${board}`, TTL_MS), types);
  } catch {
    return [];
  }
}

export async function fetchAshby(ctx?: FetchContext): Promise<MarketJob[]> {
  return (await Promise.all(ASHBY_BOARDS.map((b) => fetchBoard(b, ctx?.types)))).flat();
}
