import { countriesFromLocation, mergeCountries } from "../eligibility";
import { cachedJson } from "../http";
import { asArray, isRecord, str, toIso } from "../text";
import type { MarketJob, SourceDescriptor, FetchContext, Workplace } from "../types";
import { makeJob, mapSafe } from "./build";
import { companyName, WORKABLE_BOARDS } from "./ats-companies";

export const SOURCE: SourceDescriptor = {
  id: "workable",
  name: "Workable job boards",
  url: "https://apply.workable.com",
  termsNote:
    "Workable's help article 'What is the Workable API' lists the account jobs endpoint (www.workable.com/api/accounts/<slug>, which serves the widget payload) as a public endpoint called without a token. It states no terms, rate limit or attribution requirement. We credit the employer, link to its own posting, send one request per second and cache 30 min.",
};

const TTL_MS = 30 * 60 * 1000;

export function parseWorkable(board: string, data: unknown, types: Workplace[] = ["remote"]): MarketJob[] {
  const company = isRecord(data) && str(data.name) ? str(data.name) : companyName(board);
  return mapSafe(isRecord(data) ? asArray(data.jobs) : [], (raw) => {
    if (!isRecord(raw)) return null;
    // Workable only says whether a role is remote; anything else is reported as on-site (it may include hybrid roles).
    const workplace: Workplace = raw.telecommuting === true ? "remote" : "onsite";
    if (!types.includes(workplace)) return null;
    const places = asArray(raw.locations).flatMap((l) => (isRecord(l) ? [str(l.city) ? `${str(l.city)}, ${str(l.country)}` : str(l.country)] : []));
    const location = places.length > 0 ? places.join("; ") : [str(raw.city), str(raw.country)].filter(Boolean).join(", ");
    const url = str(raw.shortlink) || str(raw.url);
    return makeJob({
      source: SOURCE.id,
      externalId: `${board}:${str(raw.shortcode)}`,
      title: str(raw.title),
      company,
      url,
      applyUrl: str(raw.application_url) || undefined,
      location,
      remote: workplace === "remote",
      workplace,
      countries: mergeCountries((places.length > 0 ? places : [location]).map(countriesFromLocation)),
      postedAt: toIso(raw.published_on) ?? toIso(raw.created_at),
      descriptionHtml: str(raw.description),
      tags: [str(raw.department), str(raw.function), str(raw.employment_type)].filter(Boolean),
      attribution: { name: company, url },
    });
  });
}

async function fetchBoard(board: string, types?: Workplace[]): Promise<MarketJob[]> {
  try {
    return parseWorkable(board, await cachedJson(`https://apply.workable.com/api/v1/widget/accounts/${board}?details=true`, TTL_MS), types);
  } catch {
    return [];
  }
}

export async function fetchWorkable(ctx?: FetchContext): Promise<MarketJob[]> {
  return (await Promise.all(WORKABLE_BOARDS.map((b) => fetchBoard(b, ctx?.types)))).flat();
}
