/**
 * APP-547 · Pure matching helpers over JobFacts, for the profile wizard answers (APP-546 B wires them into the UI).
 *
 * Rules (decided by Pedro, 28/11): jobs the person is not eligible for are still shown, at the end, with the reason. So this
 * returns reasons, not a filter. A reason is `blocking` when the person cannot take the job as things stand (country they
 * cannot work in, no sponsorship, a workplace they ruled out); non-blocking reasons are worth a hint (sponsorship not stated).
 * Unknown job facts never block: the posting simply did not say.
 */
import type { EmploymentType, JobFacts, WorkplaceKind } from "./facts";

const EU27 = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");
const EEA = [...EU27, "IS", "LI", "NO"];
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
};

export type EligibilityReasonCode =
  | "workplace"
  | "remote_region"
  | "office_country"
  | "no_sponsorship"
  | "sponsorship_unknown";

export type EligibilityReason = { code: EligibilityReasonCode; blocking: boolean; countries?: string[] };

export type JobForEligibility = Pick<JobFacts, "workplace" | "locations" | "remoteRegions" | "visaSponsorship">;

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
