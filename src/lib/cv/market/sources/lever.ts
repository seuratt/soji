import { countriesFromLocation, mergeCountries } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, str, strList, toIso } from "../text";
import type { MarketJob, SourceDescriptor, FetchContext, Workplace } from "../types";
import { makeJob, mapSafe } from "./build";
import { companyName, LEVER_BOARDS } from "./ats-companies";

export const SOURCE: SourceDescriptor = {
  id: "lever",
  name: "Lever job boards",
  url: "https://jobs.lever.co",
  termsNote:
    "Lever Postings API (github.com/lever/postings-api): designed to build a job site; published postings are publicly viewable; no key for GET, no attribution or GET rate limit stated. We credit the employer, link to its own posting, send one request per second, and cache 30 min.",
};

const TTL_MS = 30 * 60 * 1000;

export function parseLever(board: string, data: unknown, types: Workplace[] = ["remote"]): MarketJob[] {
  return mapSafe(asArray(data), (raw) => {
    if (!isRecord(raw)) return null;
    const cats = isRecord(raw.categories) ? raw.categories : {};
    const all = strList(cats.allLocations);
    const primary = str(cats.location);
    const kind = str(raw.workplaceType).toLowerCase();
    const workplace: Workplace | null = kind === "remote" ? "remote" : kind === "hybrid" ? "hybrid" : kind === "on-site" || kind === "onsite" ? "onsite" : null;
    if (!workplace || !types.includes(workplace)) return null;
    const fromText = mergeCountries([primary, ...all].filter(Boolean).map(countriesFromLocation));
    const country = str(raw.country).toUpperCase();
    // A bare "Remote" with the posting country set: the country is the best evidence we have.
    const countries = Array.isArray(fromText) && fromText.length === 0 && /^[A-Z]{2}$/.test(country) ? [country] : fromText;
    const url = str(raw.hostedUrl);
    const company = companyName(board);
    return makeJob({
      source: SOURCE.id,
      externalId: `${board}:${str(raw.id)}`,
      title: str(raw.text),
      company,
      url,
      applyUrl: str(raw.applyUrl) || undefined,
      location: [primary, ...all.filter((l) => l !== primary)].filter(Boolean).join(", "),
      remote: workplace === "remote",
      workplace,
      countries,
      postedAt: toIso(raw.createdAt),
      descriptionHtml: str(raw.descriptionPlain) || str(raw.description),
      tags: [str(cats.department), str(cats.team), str(cats.commitment)].filter(Boolean),
      attribution: { name: company, url },
    });
  });
}

async function fetchBoard(board: string, types?: Workplace[]): Promise<MarketJob[]> {
  try {
    return parseLever(board, await cachedJson(`https://api.lever.co/v0/postings/${board}?mode=json`, TTL_MS), types);
  } catch {
    return [];
  }
}

export async function fetchLever(ctx?: FetchContext): Promise<MarketJob[]> {
  return (await Promise.all(LEVER_BOARDS.map((b) => fetchBoard(b, ctx?.types)))).flat();
}
