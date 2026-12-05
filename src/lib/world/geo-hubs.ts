import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { cityBySlug, cityName, citiesOf } from "@/lib/tech-jobs/cities";
import { countryName } from "./visa-copy";
import { wdb, worldEnabled } from "./db";
import { readSnapshot, type WorldFacets } from "./queries";
import { worldJobGeo } from "@/lib/geo/job-geo";
import { foldTown, parseLocation } from "@/lib/geo/parse-location";
import { NAV_SEARCHED_KEY } from "./nav-searched";
import { buildWorldNav, countryHubPath, GEO_HUB_LIMIT, hubCountries, searchedCountries, type CountryCount, type WorldCitySummary, type WorldNavData, worldCityHubPath } from "./geo-hub-paths";

/**
 * Worldwide country and city hubs + the header "Worldwide" menu, behind the switch `world_geo_hubs` (AppSetting, OFF by
 * default; value "true" turns it on, like the other site switches). Off: the pages 404, the sitemap leaves them out, the
 * menu is the plain link and the list keeps its ?country= filter links.
 *
 * Counts come only from the snapshots scripts/world-snapshots.ts writes on the VPS (`snap:facets` countryAll/country and
 * `snap:worldCities`); a page never counts the table (7.9 M rows). The country hub reads its newest roles with one indexed
 * LIMIT query (closedAt, country, postedAt, firstSeenAt); the city hub reads the ids its snapshot lists.
 */
export const WORLD_GEO_HUBS_KEY = "world_geo_hubs";

let flagMem: { at: number; v: boolean } | null = null;
/**
 * The switch, kept 60 s in memory. Outside production WORLD_GEO_HUBS=on|off overrides it (local smoke tests without the
 * site database); in production only WORLD_GEO_HUBS=off is honoured (a kill switch), never an "on".
 */
export const getWorldGeoHubsOn = cache(async (env: NodeJS.ProcessEnv = process.env): Promise<boolean> => {
  const override = (env.WORLD_GEO_HUBS ?? "").toLowerCase();
  if (override === "off") return false;
  if (override === "on" && env.NODE_ENV !== "production") return true;
  if (flagMem && Date.now() - flagMem.at < 60_000) return flagMem.v;
  const row = await prisma.appSetting.findUnique({ where: { key: WORLD_GEO_HUBS_KEY } }).catch(() => null);
  flagMem = { at: Date.now(), v: row?.value === "true" };
  return flagMem.v;
});

/** Open roles per country from the snapshot: every country once the snapshot has `countryAll`, else the top 60. */
export async function snapshotCountryCounts(): Promise<CountryCount[]> {
  const f = await readSnapshot<(WorldFacets & { countryAll?: CountryCount[] }) | null>("facets", null);
  return hubCountries(f?.countryAll ?? f?.country ?? []);
}

export const snapshotCityCounts = () => readSnapshot<Record<string, WorldCitySummary>>("worldCities", {});

const card = { id: true, slug: true, techSlug: true, title: true, company: true, location: true, workMode: true, summary: true, lastSeenAt: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, visa: true } as const;

/**
 * Copies of one role (same title and employer) shown as one card: the newest stays, `copies` counts the other distinct
 * locations ("+3 locations"; UX QA 2026-12-05). Copies in the same place merge without a badge (QA B round 3): `placeOf`
 * gives the place key, by default the folded location text.
 */
export function mergeCopies<T extends { title: string; company: string; location?: string }>(rows: T[], placeOf: (r: T) => string = placeKey): (T & { copies: number })[] {
  const key = (r: T) => `${r.company.trim().toLowerCase()}|${r.title.trim().toLowerCase()}`;
  const out = new Map<string, { row: T & { copies: number }; places: Set<string> }>();
  for (const r of rows) {
    const k = key(r);
    const seen = out.get(k);
    if (seen) {
      seen.places.add(placeOf(r));
      seen.row.copies = distinctPlaces(seen.places) - 1;
    } else out.set(k, { row: { ...r, copies: 0 }, places: new Set([placeOf(r)]) });
  }
  return [...out.values()].map((x) => x.row);
}

const STATE_NAME_CODE: Record<string, string> = Object.fromEntries(
  [
    // US
    "alabama AL|alaska AK|arizona AZ|arkansas AR|california CA|colorado CO|connecticut CT|delaware DE|florida FL|georgia GA|hawaii HI|idaho ID",
    "illinois IL|indiana IN|iowa IA|kansas KS|kentucky KY|louisiana LA|maine ME|maryland MD|massachusetts MA|michigan MI|minnesota MN",
    "mississippi MS|missouri MO|montana MT|nebraska NE|nevada NV|new hampshire NH|new jersey NJ|new mexico NM|new york NY|north carolina NC",
    "north dakota ND|ohio OH|oklahoma OK|oregon OR|pennsylvania PA|rhode island RI|south carolina SC|south dakota SD|tennessee TN|texas TX",
    "utah UT|vermont VT|virginia VA|washington WA|west virginia WV|wisconsin WI|wyoming WY|district of columbia DC",
    // Canada
    "alberta AB|british columbia BC|manitoba MB|new brunswick NB|newfoundland NL|newfoundland and labrador NL|nova scotia NS",
    "northwest territories NT|nunavut NU|ontario ON|prince edward island PE|quebec QC|saskatchewan SK|yukon YT",
    // Australia
    "new south wales NSW|victoria VIC|queensland QLD|western australia WA|south australia SA|tasmania TAS|northern territory NT|australian capital territory ACT",
  ]
    .join("|")
    .split("|")
    .map((x) => {
      const i = x.lastIndexOf(" ");
      return [x.slice(0, i), x.slice(i + 1).toLowerCase()];
    }),
);
/** A US/CA/AU state as its code, whether written as a code or by name ("Oregon", "OR" → "or"). */
const stateKey = (region: string) => {
  const k = foldTown(region);
  return STATE_NAME_CODE[k] ?? k;
};

/** Distinct places among keys: a town without its state ("austin") is the same place as that town with one ("austin|tx"). */
function distinctPlaces(keys: Set<string>): number {
  let n = 0;
  for (const k of keys) if (k.includes("|") || ![...keys].some((x) => x.startsWith(`${k}|`))) n++;
  return n;
}

/**
 * Place key of a role for "+N locations", the same on country and city hubs (QA B round 4): a hub city in any spelling is that
 * city ("Lisbon", "Lisboa, Portugal", "Lisbon - Store 12"; "Munich", "München", "Muenchen"); otherwise the town the location
 * names, folded (foldTown), else the whole folded line. In the US, Canada and Australia the state is part of the key (QA B
 * round 5: "Portland, OR" and "Portland, ME" are two places), as its code whether written as a code or by name (round 6:
 * "Oregon" is "OR").
 */
export function placeKey(r: { location?: string }): string {
  const loc = r.location ?? "";
  const p = parseLocation(loc);
  const state = (p.primary === "US" || p.primary === "CA" || p.primary === "AU") && p.region ? `|${stateKey(p.region)}` : "";
  const at = citiesOf(loc, []);
  if (at.length === 1) return `city:${at[0]}${state}`;
  const town = at.length ? null : p.locality;
  return `${foldTown(town || loc)}${state}`;
}

const cc = (s: string) => s.split(" ");
/**
 * Neighbour groups for the related-country links of a thin hub, most specific first (QA B round 3: sub-regions, so Senegal
 * points to West Africa, not Botswana, and Georgia, Azerbaijan and Liechtenstein have neighbours). Navigation only; the
 * parser's region words are separate (parse-location REGIONS).
 */
const RELATED_REGIONS: string[][] = [
  cc("DK FI IS NO SE"), cc("EE LV LT"), cc("BE NL LU"), cc("DE AT CH LI"), cc("PT ES AD"), cc("GB IE"), cc("FR MC BE LU CH"),
  cc("IT SM MT VA"), cc("GR CY"), cc("PL CZ SK HU"), cc("RO BG MD"), cc("SI HR BA RS ME MK AL XK"), cc("UA BY MD PL"),
  cc("GE AM AZ"), cc("RU BY UA KZ"), cc("KZ UZ KG TJ TM"), cc("TR GR CY GE"), cc("IR AF PK TM TJ"),
  cc("AE SA QA KW BH OM YE"), cc("IL JO LB PS SY IQ"), cc("EG LY SD"), cc("MA DZ TN LY MR"),
  cc("SN GM GW GN SL LR CI ML BF GH TG BJ NE NG CV MR"), cc("CM CF TD CG CD GA GQ ST"), cc("KE UG TZ RW BI ET SO DJ ER SS"),
  cc("ZA BW NA ZW ZM MZ MW LS SZ AO MG MU SC KM"),
  cc("IN PK BD LK NP BT MV"), cc("CN HK TW MO MN"), cc("JP KR"), cc("SG MY ID TH VN PH KH LA MM BN TL"),
  cc("AU NZ"), cc("FJ PG SB VU WS TO"),
  cc("US CA"), cc("MX GT BZ HN SV NI CR PA"), cc("CU DO HT JM PR TT BS BB"), cc("CO VE EC PE BO"), cc("GY SR BR VE TT"), cc("BR AR UY PY CL"),
  cc("AT BE FR DE IE LU NL CH GB PT ES IT"),
];

/** Up to `n` other countries of the same neighbour group that have a hub (biggest first): links for a thin hub. */
export function relatedCountryCodes(code: string, counts: CountryCount[], n = 4): string[] {
  const has = new Map(counts.map((c) => [c.code, c.n]));
  for (const list of RELATED_REGIONS) {
    if (!list.includes(code)) continue;
    const others = list.filter((c) => c !== code && (has.get(c) ?? 0) > 0).sort((a, b) => (has.get(b) ?? 0) - (has.get(a) ?? 0));
    if (others.length) return others.slice(0, n);
  }
  return [];
}

/** One country hub: total from the snapshot, newest roles by the (closedAt, country, postedAt, firstSeenAt) index. */
export async function countryHub(code: string) {
  const n = (await snapshotCountryCounts()).find((c) => c.code === code)?.n ?? 0;
  if (!n) return null;
  const rows = await wdb().worldJob.findMany({
    where: { closedAt: null, country: code },
    select: { ...card, country: true, countries: true },
    orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
    take: GEO_HUB_LIMIT * 2,
  });
  // Per role, the location text decides (guard.ts): a "Phoenix, AZ" row stored as Azerbaijan is not listed on its hub.
  const kept = rows.filter((r) => { const g = worldJobGeo(r); return !g.fixed || g.codes.includes(code); });
  const jobs = mergeCopies(kept).slice(0, GEO_HUB_LIMIT);
  const lastSeen = jobs.reduce((m, j) => Math.max(m, j.lastSeenAt.getTime()), 0);
  // Work modes among the roles read (the newest GEO_HUB_LIMIT × 2, not the whole country: accepted by QA B round 4), for the
  // intro (QA B round 3: name only the modes present).
  const modes = [...new Set(kept.map((r) => r.workMode))];
  return { n, jobs, modes, checked: lastSeen ? new Date(lastSeen) : null };
}

/** One city hub: total and ids from the snapshot, cards by primary key. */
export async function worldCityHub(slug: string) {
  const city = cityBySlug(slug);
  const sum = city ? (await snapshotCityCounts())[city.slug] : undefined;
  if (!city || !sum?.n) return null;
  const ids = sum.ids.slice(0, GEO_HUB_LIMIT * 2);
  const found = ids.length ? await wdb().worldJob.findMany({ where: { id: { in: ids }, closedAt: null }, select: card }) : [];
  const order = new Map(ids.map((id, i) => [id, i]));
  found.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const rows = mergeCopies(found).slice(0, GEO_HUB_LIMIT);
  const lastSeen = rows.reduce((m, j) => Math.max(m, j.lastSeenAt.getTime()), 0);
  return { city, n: sum.n, jobs: rows, checked: lastSeen ? new Date(lastSeen) : null };
}

/**
 * Cross-links into the hubs from other pages (QA B 2026-12-05: AI country page and visa hub → country hub, Tech city hub →
 * Worldwide city hub): the hub path only while the switch is on and the hub has roles in the snapshot (it would 404 otherwise).
 * Never throws: a page without the world database simply shows no link.
 */
export async function countryHubLink(code: string): Promise<string | null> {
  try {
    if (!worldEnabled() || !(await getWorldGeoHubsOn())) return null;
    return (await snapshotCountryCounts()).some((c) => c.code === code && c.n > 0) ? countryHubPath(code) : null;
  } catch {
    return null;
  }
}

export async function cityHubLink(slug: string): Promise<string | null> {
  try {
    if (!worldEnabled() || !(await getWorldGeoHubsOn())) return null;
    return ((await snapshotCityCounts())[slug]?.n ?? 0) > 0 ? worldCityHubPath(slug) : null;
  } catch {
    return null;
  }
}

let navMem: Map<string, { at: number; v: WorldNavData }> = new Map();
let navInflight: Map<string, Promise<WorldNavData>> = new Map();

/** Weekly list from scripts/world-nav-searched.ts (AppSetting), else env WORLD_NAV_SEARCHED, else the default. */
async function navSearched(): Promise<string[]> {
  if (process.env.WORLD_NAV_SEARCHED) return searchedCountries();
  const row = await prisma.appSetting.findUnique({ where: { key: NAV_SEARCHED_KEY } }).catch(() => null);
  return searchedCountries({ WORLD_NAV_SEARCHED: row?.value ?? "" } as unknown as NodeJS.ProcessEnv);
}

async function buildNav(locale: string, labels: WorldNavData["labels"], allJobs: string): Promise<WorldNavData> {
  const [counts, cities, searched] = await Promise.all([snapshotCountryCounts(), snapshotCityCounts(), navSearched()]);
  return buildWorldNav({ counts, cities, searched, countryName: (code) => countryName(code, locale), cityName: (c) => cityName(c, locale), labels, allJobs });
}

/**
 * The header menu for one locale: built from the snapshots, kept 10 minutes in memory and refreshed in the background, so
 * a page never waits on the world database for its header (a first build waits at most 800 ms, then the plain link).
 */
export async function worldNavData(locale: string, labels: WorldNavData["labels"], allJobs: string): Promise<WorldNavData | undefined> {
  if (!worldEnabled() || !(await getWorldGeoHubsOn())) return undefined;
  const mem = navMem.get(locale);
  const refresh = () => {
    let p = navInflight.get(locale);
    if (!p) {
      p = buildNav(locale, labels, allJobs).then((v) => { navMem.set(locale, { at: Date.now(), v }); return v; }).finally(() => navInflight.delete(locale));
      navInflight.set(locale, p);
    }
    return p;
  };
  // No snapshot numbers yet (or none readable): the plain link, not an empty menu.
  const usable = (v: WorldNavData | undefined) => (v && (v.countries.length || v.cities.length) ? v : undefined);
  if (mem) {
    if (Date.now() - mem.at > 600_000) refresh().catch(() => undefined);
    return usable(mem.v);
  }
  const timeout = new Promise<undefined>((r) => setTimeout(() => r(undefined), 800));
  return usable(await Promise.race([refresh().catch(() => undefined), timeout]));
}

/** Test hook. */
export function resetWorldNavCache() {
  navMem = new Map();
  navInflight = new Map();
  flagMem = null;
}
