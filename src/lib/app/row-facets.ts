/**
 * APP-553 · Filter facets and visa state of the App's job rows, per source (computed on the server, where the postings'
 * texts and the person's profile are). Worldwide rows read theirs from columns (world-feed.ts `worldRowFacets`).
 */
import type { JobFacts } from "@/lib/jobs/facts";
import { countriesFromLocation } from "@/lib/cv/market/eligibility";
import { visaSignal } from "@/lib/world/visa";
import { extractSalary } from "@/lib/world/salary";
import { payPeriod } from "./format-pay";
import { jobWorkTypes } from "./job-work-types";
import { jobFacets, type JobFacets, type JobMode } from "./job-filters";
import { adVisa, visaStatusFor, workRights, type SponsorRecord, type VisaPerson, type VisaStatus } from "./visa-status";

const MODES: Record<string, JobMode> = { REMOTE: "remote", HYBRID: "hybrid", ONSITE: "onsite" };

/** Where a role is done: offices for hybrid / on-site, the stated remote countries, or the location text's countries. */
function placesOf(facts: JobFacts, location: string | null | undefined, remote: boolean): { countries: string[]; city: string | null } {
  const offices = facts.locations.map((l) => l.country).filter((c): c is string => !!c);
  if (!remote && offices.length) return { countries: offices, city: facts.locations[0]?.city ?? null };
  if (facts.remoteRegions.length) return { countries: facts.remoteRegions, city: null };
  const fromText = countriesFromLocation(location ?? "");
  return { countries: fromText === "worldwide" ? ["worldwide"] : fromText, city: null };
}

/** A SOJI (IA) job: remote hourly projects by default; pay as stored (period inferred like the row, format-pay.ts). */
export function sojiFacets(j: { title: string; company: string; location?: string | null; remote?: boolean | null; salaryMin?: number | null; salaryMax?: number | null; salaryCurrency?: string | null }, facts: JobFacts): JobFacets {
  const remote = j.remote !== false;
  const top = Math.max(j.salaryMin ?? 0, j.salaryMax ?? 0);
  const stored = top > 0 ? { min: j.salaryMin ?? null, max: j.salaryMax ?? null, period: payPeriod(top), currency: j.salaryCurrency ?? "USD" } : null;
  const s = facts.salary;
  return jobFacets({
    title: j.title,
    company: j.company,
    ...placesOf(facts, j.location, remote),
    modes: facts.workplace.length ? facts.workplace.map((w) => MODES[w]) : [remote ? "remote" : "onsite"],
    kinds: jobWorkTypes({ source: "soji", title: j.title, employmentTypes: null }),
    salary: s ? { min: s.min, max: s.max, period: s.period, currency: s.currency } : stored,
    ad: adVisa(facts.visaSponsorship),
  });
}

/**
 * A Tech & Startups role: remote; the visa signal and pay read with the Worldwide rules (src/lib/world/visa.ts, salary.ts,
 * the "anúncio" source), the APP-547 facts when those say nothing.
 */
export function techFacets(t: { title: string; company: string; countries: string[]; salaryText?: string | null; description: string }, facts: JobFacts, kinds: ReturnType<typeof jobWorkTypes>): JobFacets {
  const pay = extractSalary([t.salaryText, t.description].filter(Boolean).join("\n\n"), t.countries.length === 1 ? t.countries[0] : "");
  const s = pay ?? facts.salary;
  return jobFacets({
    title: t.title,
    company: t.company,
    countries: t.countries,
    modes: ["remote"],
    kinds,
    salary: s ? { min: s.min, max: s.max, period: s.period, currency: s.currency } : null,
    ad: visaSignal(t.description) ?? adVisa(facts.visaSponsorship),
  });
}

/** The person's work rights (null: no nationality nor authorisation → no visa state anywhere). */
export const rightsOf = (p: VisaPerson | null | undefined) => workRights(p);

/** `registers`: entries of official registers for the job's company (lookup.ts); each counts only for its own country. */
export function visaOf(f: JobFacets, rights: Set<string> | null, registers?: SponsorRecord[]): VisaStatus | null {
  return visaStatusFor({ countries: f.countries, worldwide: f.worldwide, ad: f.ad, registers }, rights);
}
