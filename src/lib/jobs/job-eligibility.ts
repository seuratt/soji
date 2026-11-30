/**
 * APP-547 · Pure matching helpers over JobFacts, for the profile wizard answers (APP-546 B wires them into the UI).
 *
 * Rules (decided by Pedro, 28/11): jobs the person is not eligible for are still shown, at the end, with the reason. So this
 * returns reasons, not a filter. A reason is `blocking` when the person cannot take the job as things stand (country they
 * cannot work in, no sponsorship, a workplace they ruled out); non-blocking reasons are worth a hint (sponsorship not stated).
 * Unknown job facts never block: the posting simply did not say.
 */
import type { EmploymentType, JobFacts, WorkplaceKind } from "./facts";
import { distanceKm, findCity, sameCityName } from "./cities";

export const EU27 = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");
export const EEA = [...EU27, "IS", "LI", "NO"];
/** Region tokens a person may pick in the wizard ("I can work anywhere in the EU"). */
const PREF_REGIONS: Record<string, string[]> = { EU: EU27, EEA, SCHENGEN: [...EU27.filter((c) => !["IE", "CY"].includes(c)), "IS", "LI", "NO", "CH"] };

export type ProfilePrefs = {
  /** Workplaces the person accepts. Empty / absent = any. */
  workplaces?: WorkplaceKind[];
  /** Countries (ISO alpha-2) or region tokens (EU, EEA, SCHENGEN) where the person already has the right to work. */
  workCountries?: string[];
  /** Willing to move: "no", only to `relocateCountries`, or anywhere. */
  relocate?: "no" | "countries" | "any";
  relocateCountries?: string[];
  /** Needs the employer to sponsor a visa to work in a country they are not authorised in. */
  needsSponsorship?: boolean;
  /** Accepts working remotely for a company abroad as a contractor / through an EOR. */
  remoteAbroad?: boolean;
  /** APP-546 B: remote roles the person looks for — open to these countries / regions ("worldwide" = any). Ordering hint. */
  remoteScope?: string[];
  /** APP-546 B: cities for hybrid / on-site roles (coordinates when the city is in cities.ts) and the distance accepted. */
  cities?: { city: string; country: string | null; lat?: number | null; lng?: number | null }[];
  /** Kilometres around a chosen city; 0 / null = the city itself only. */
  maxDistanceKm?: number | null;
  /** APP-546 B: the person's UTC offset (hours) and the most hours of difference they accept with a role's stated time zone. */
  tzOffsetHours?: number | null;
  tzMaxDiffHours?: number | null;
};

export type EligibilityReasonCode =
  | "workplace"
  | "remote_region"
  | "office_country"
  | "no_sponsorship"
  | "sponsorship_unknown"
  | "remote_scope"
  | "far_city"
  | "timezone";

export type EligibilityReason = { code: EligibilityReasonCode; blocking: boolean; countries?: string[]; cities?: string[]; zones?: string[]; hours?: number };

export type JobForEligibility = Pick<JobFacts, "workplace" | "locations" | "remoteRegions" | "visaSponsorship"> & Partial<Pick<JobFacts, "timezoneOverlap">>;

/** UTC offsets of the time-zone abbreviations postings use (standard time; a ±1 h summer shift does not change the hint). */
const ZONE_OFFSETS: Record<string, number> = {
  UTC: 0, GMT: 0, WET: 0, WEST: 1, BST: 1, CET: 1, CEST: 2, EET: 2, EEST: 3, MSK: 3,
  EST: -5, EDT: -4, ET: -5, CST: -6, CDT: -5, CT: -6, MST: -7, MDT: -6, MT: -7, PST: -8, PDT: -7, PT: -8,
  BRT: -3, ART: -3, IST: 5.5, SGT: 8, HKT: 8, JST: 9, KST: 9, AEST: 10, AEDT: 11, NZST: 12,
};
export const zoneOffset = (z: string): number | null => {
  const k = z.trim().toUpperCase();
  if (k in ZONE_OFFSETS) return ZONE_OFFSETS[k];
  const m = k.match(/^(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) + Number(m[3] ?? 0) / 60) : null;
};

export const expandRegions = (list: readonly string[] | undefined): Set<string> => expand(list);

const expand = (list: readonly string[] | undefined): Set<string> => {
  const out = new Set<string>();
  for (const raw of list ?? []) {
    const c = raw.trim().toUpperCase();
    if (PREF_REGIONS[c]) for (const x of PREF_REGIONS[c]) out.add(x);
    else if (/^[A-Z]{2}$/.test(c)) out.add(c);
  }
  return out;
};

/**
 * Can this person take this job? `eligible` is false only when a blocking reason exists.
 * - Workplace: the job's workplaces must intersect the person's (unknown job workplace never blocks).
 * - Remote roles restricted to countries: the person must be authorised in one of them, or accept working remotely
 *   from abroad as a contractor (then it is a hint, not a block).
 * - Hybrid / on-site roles in a country the person cannot work in: blocks unless they would relocate there; when they would
 *   but need a visa, the posting's sponsorship decides (NO blocks, UNKNOWN is a hint).
 */
export function jobEligibility(job: JobForEligibility, prefs: ProfilePrefs): { eligible: boolean; reasons: EligibilityReason[] } {
  const reasons: EligibilityReason[] = [];
  const auth = expand(prefs.workCountries);
  const accepts = prefs.workplaces?.length ? new Set(prefs.workplaces) : null;

  if (accepts && job.workplace.length && !job.workplace.some((w) => accepts.has(w))) reasons.push({ code: "workplace", blocking: true });

  const remoteOk = !accepts || accepts.has("REMOTE");
  if (job.workplace.includes("REMOTE") && remoteOk) {
    const regions = job.remoteRegions;
    const restricted = regions.length > 0 && !regions.includes("worldwide");
    if (restricted && auth.size > 0 && !regions.some((c) => auth.has(c.toUpperCase()))) {
      reasons.push({ code: "remote_region", blocking: !prefs.remoteAbroad, countries: regions.slice(0, 8) });
    }
  }

  const officeKinds = job.workplace.filter((w) => w !== "REMOTE" && (!accepts || accepts.has(w)));
  if (officeKinds.length && job.locations.length && auth.size > 0) {
    const offices = [...new Set(job.locations.map((l) => l.country).filter((c): c is string => !!c))];
    const workable = offices.filter((c) => auth.has(c));
    if (offices.length && !workable.length) {
      const moveTo = prefs.relocate === "any" ? offices : prefs.relocate === "countries" ? offices.filter((c) => expand(prefs.relocateCountries).has(c)) : [];
      if (!moveTo.length) reasons.push({ code: "office_country", blocking: true, countries: offices });
      else if (prefs.needsSponsorship) {
        if (job.visaSponsorship === "NO") reasons.push({ code: "no_sponsorship", blocking: true, countries: moveTo });
        else if (job.visaSponsorship === "UNKNOWN") reasons.push({ code: "sponsorship_unknown", blocking: false, countries: moveTo });
      }
    }
  }
  // APP-546 B · hints that never block (ordering and the job panel's explanation).
  // Remote roles open only to countries outside the scope the person looks for (and not already a remote_region reason).
  const scope = prefs.remoteScope ?? [];
  if (job.workplace.includes("REMOTE") && remoteOk && scope.length && !scope.includes("worldwide") && !reasons.some((r) => r.code === "remote_region")) {
    const regions = job.remoteRegions;
    const restricted = regions.length > 0 && !regions.includes("worldwide");
    const wanted = expand(scope);
    if (restricted && !regions.some((c) => wanted.has(c.toUpperCase()))) reasons.push({ code: "remote_scope", blocking: false, countries: regions.slice(0, 8) });
  }
  // Hybrid / on-site offices away from every city the person chose. APP-549 QA I4: a distance we cannot measure (an office
  // without a city, or a city missing from our coordinates table) is unknown, and unknown never warns: the note only comes
  // when every office is known to be away (another country, another city with no distance set, or measured beyond it).
  const cities = prefs.cities ?? [];
  if (officeKinds.length && job.locations.length && cities.length) {
    const max = prefs.maxDistanceKm ?? 0;
    const place = (l: (typeof job.locations)[number]): "near" | "far" | "unknown" => {
      if (!l.city) return "unknown";
      let unknown = false;
      for (const pc of cities) {
        if (pc.country && l.country && pc.country !== l.country) continue;
        if (sameCityName(pc.city, l.city)) return "near";
        if (!max) continue;
        const at = findCity(l.city, l.country);
        if (pc.lat == null || pc.lng == null || !at) {
          unknown = true;
          continue;
        }
        if (distanceKm({ lat: pc.lat, lng: pc.lng }, at) <= max) return "near";
      }
      return unknown ? "unknown" : "far";
    };
    const seen = job.locations.map(place);
    const named = job.locations.map((l) => l.city).filter((x): x is string => !!x);
    if (named.length && seen.every((x) => x === "far")) reasons.push({ code: "far_city", blocking: false, cities: [...new Set(named)].slice(0, 4) });
  }
  // A stated time-zone overlap far from the person's own zone.
  const tz = job.timezoneOverlap;
  if (tz && tz.zones.length && prefs.tzOffsetHours != null && prefs.tzMaxDiffHours != null && Number.isFinite(prefs.tzMaxDiffHours)) {
    const diffs = tz.zones.map(zoneOffset).filter((x): x is number => x != null).map((o) => Math.abs(o - prefs.tzOffsetHours!));
    if (diffs.length && Math.min(...diffs) > prefs.tzMaxDiffHours) reasons.push({ code: "timezone", blocking: false, zones: tz.zones.slice(0, 3), hours: Math.round(Math.min(...diffs)) });
  }
  return { eligible: !reasons.some((r) => r.blocking), reasons };
}

/**
 * Does the job offer one of the employment types the person wants? A job whose type is not stated matches (the posting
 * did not say otherwise); an empty wish list matches everything.
 */
export function matchesTypes(job: Pick<JobFacts, "employmentTypes">, types: readonly EmploymentType[]): boolean {
  if (!types.length || !job.employmentTypes.length) return true;
  return job.employmentTypes.some((t) => types.includes(t));
}
