import { wdb } from "./db";
import { gunz, type WorkMode } from "./store";
import { typesFromText, type EmploymentType } from "@/lib/jobs/facts";
import { jobAreas, jobLevel, jobSectors } from "@/lib/app/job-filters";
import { jobWorkTypes } from "@/lib/app/job-work-types";
import type { WorkType } from "@/lib/app/profile-wizard";

/**
 * APP-553 · The App's filter facets of a Worldwide role, stored as plain columns so the App's filters read them in the
 * database (never a scan of the facts JSON): kinds of work, APP-551 areas, sectors, level (title words) and the first
 * office's city. Lists are stored as ",a,b," (LIKE '%,a,%'). Same rules as the SOJI / Tech rows in the browser
 * (job-filters.ts `jobFacets`), so a filter means one thing everywhere.
 *
 * New and changed roles get them when stored (store.ts, workday.ts). Older rows carry a lower `appV`: `backfillAppFacets`
 * fills them (scripts/world-app-facets.ts, manual or from the snapshot cron in slices). Bump APP_FACETS_VERSION when a rule
 * changes so every row is read again. A row without them simply matches no App facet filter until it is filled.
 */
export const APP_FACETS_VERSION = 2;

export type AppFacetColumns = { appKinds: string; appAreas: string; appSectors: string; appLevel: string; appCity: string; appV: number };

const KIND: Record<EmploymentType, WorkType> = { FULL_TIME: "fulltime", PART_TIME: "parttime", CONTRACT: "contract", HOURLY: "hourly" };
const packed = (v: readonly string[]) => (v.length ? `,${v.join(",")},` : "");
export const unpack = (v: string | null | undefined) => (v ? v.split(",").filter(Boolean) : []);

/**
 * "Lisbon, Portugal" → "Lisbon"; "Portugal - Lisbon Office" / "Hub - Porto" → "Lisbon" / "Porto"; "Hybrid", "United
 * States", "Remote", "PT Hours" → "" (no city named). Conservative: anything that does not look like a place name is dropped.
 */
export function cityOf(location: string, countryName: (code: string) => string | undefined, country: string): string {
  const name = (country ? countryName(country) : undefined)?.toLowerCase();
  const first = location.split(/\s*[;|]\s*/)[0]?.split(",")[0]?.replace(/\s*\+\d+$/, "").trim() ?? "";
  const parts = first.split(/\s+[-–]\s+/).map((x) => x.replace(/\b(office|hub|hq|headquarters|campus)\b/gi, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const isCountry = (x: string) => x.toLowerCase() === name || x.toUpperCase() === country || /^(united states( of america)?|usa|us|uk|united kingdom)$/i.test(x);
  const city = parts.find((x) => !isCountry(x)) ?? "";
  if (!city || /\d|\b(hours?|hybrid|on-?site|in[- ]office|remote|anywhere|worldwide|multiple|locations?|various|flexible)\b/i.test(city)) return "";
  return city.slice(0, 80);
}

const EN = new Intl.DisplayNames(["en"], { type: "region" });
const enName = (c: string) => {
  try {
    return EN.of(c);
  } catch {
    return undefined;
  }
};

export function appFacetsFor(r: { title: string; company: string; description: string; location: string; country: string; workMode: WorkMode | string }): AppFacetColumns {
  const stated = typesFromText(r.description).map((t) => KIND[t]);
  // The same kinds the App row shows (jobWorkTypes: stated kinds, else the title's words, else full time).
  const kinds = jobWorkTypes({ source: "world", title: r.title, employmentTypes: stated.length ? [...new Set(stated)] : null }) ?? [];
  return {
    appKinds: packed(kinds),
    appAreas: packed(jobAreas(r.title)),
    appSectors: packed(jobSectors(r.title, r.company)),
    appLevel: jobLevel(r.title) ?? "",
    appCity: cityOf(r.location, enName, r.country),
    appV: APP_FACETS_VERSION,
  };
}

/** One batch of open, non-mirrored rows below the current version. `done` once none is left. */
export async function backfillAppFacets(batch = 500): Promise<{ read: number; done: boolean }> {
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { techSlug: null, OR: [{ appV: null }, { appV: { lt: APP_FACETS_VERSION } }] },
    select: { id: true, title: true, company: true, location: true, country: true, workMode: true, descZ: true },
    orderBy: { id: "asc" },
    take: batch,
  });
  for (const r of rows) await db.worldJob.update({ where: { id: r.id }, data: appFacetsFor({ ...r, description: gunz(r.descZ) }) });
  return { read: rows.length, done: rows.length < batch };
}
