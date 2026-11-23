import { countriesFromLocation, mergeCountries } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, str, toIso } from "../text";
import type { MarketJob, SourceDescriptor, FetchContext, Workplace } from "../types";
import { makeJob, mapSafe } from "./build";
import { GREENHOUSE_BOARDS } from "./ats-companies";

export const SOURCE: SourceDescriptor = {
  id: "greenhouse",
  name: "Greenhouse job boards",
  url: "https://boards.greenhouse.io",
  termsNote:
    "Greenhouse Job Board API (docs.greenhouse.io/job-board.html): 'Job Board data is publicly available, so authentication is not required for any GET endpoints'. No attribution or rate limit is stated; we credit the employer, link to its own posting, send one request per second, and cache 30 min.",
};

const TTL_MS = 30 * 60 * 1000;
const REMOTE = /remote|anywhere|distributed/i;

export function parseGreenhouse(board: string, data: unknown, types: Workplace[] = ["remote"]): MarketJob[] {
  return mapSafe(isRecord(data) ? asArray(data.jobs) : [], (raw) => {
    if (!isRecord(raw)) return null;
    const location = isRecord(raw.location) ? str(raw.location.name) : "";
    const title = str(raw.title);
    // Greenhouse has no workplace field: the location text says remote or hybrid, and an office city means on-site.
    const workplace: Workplace = REMOTE.test(location) || /\(remote\b/i.test(title) ? "remote" : /hybrid/i.test(`${location} ${title}`) ? "hybrid" : "onsite";
    if (!types.includes(workplace) || (workplace === "onsite" && !location.trim())) return null;
    const url = str(raw.absolute_url);
    const fromLocation = countriesFromLocation(location);
    // A bare "Remote" says nothing; the office the role belongs to (Lisbon, London...) is the next best evidence.
    const offices = asArray(raw.offices).flatMap((o) => (isRecord(o) ? [countriesFromLocation(str(o.location) || str(o.name))] : []));
    const countries = Array.isArray(fromLocation) && fromLocation.length === 0 ? mergeCountries(offices.filter((c) => c !== "worldwide")) : fromLocation;
    const company = str(raw.company_name) || board;
    return makeJob({
      source: SOURCE.id,
      externalId: `${board}:${str(raw.id)}`,
      title,
      company,
      url,
      location,
      remote: workplace === "remote",
      workplace,
      countries,
      postedAt: toIso(raw.first_published) ?? toIso(raw.updated_at),
      descriptionHtml: str(raw.content),
      tags: asArray(raw.departments).flatMap((d) => (isRecord(d) ? [str(d.name)] : [])).filter(Boolean),
      attribution: { name: company, url },
    });
  });
}

async function fetchBoard(board: string, types?: Workplace[]): Promise<MarketJob[]> {
  try {
    return parseGreenhouse(board, await cachedJson(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`, TTL_MS), types);
  } catch {
    return [];
  }
}

/** Remote roles of every listed board. A board that fails is skipped. */
export async function fetchGreenhouse(ctx?: FetchContext): Promise<MarketJob[]> {
  return (await Promise.all(GREENHOUSE_BOARDS.map((b) => fetchBoard(b, ctx?.types)))).flat();
}
