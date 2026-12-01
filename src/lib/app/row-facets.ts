/**
 * APP-553 · Filter facets and visa state of the App's job rows, per source (computed on the server, where the postings'
 * texts and the person's profile are). Worldwide rows read theirs from columns (world-feed.ts `worldRowFacets`).
 */
import type { JobFacts } from "@/lib/jobs/facts";
import type { EligibilityReason } from "@/lib/jobs/job-eligibility";
import type { CanApply } from "./eligibility";
import { countriesFromLocation } from "@/lib/cv/market/eligibility";
import { visaSignal } from "@/lib/world/visa";
import { extractSalary } from "@/lib/world/salary";
import { payPeriod } from "./format-pay";
import { jobWorkTypes } from "./job-work-types";
import { jobFacets, type JobFacets, type JobMode } from "./job-filters";
import { adVisa, sponsorSignal, visaStatusFor, workRights, type SponsorRecord, type VisaPerson, type VisaStatus } from "./visa-status";
import type { SponsorLookup } from "@/lib/visa-sponsors/lookup";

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

const REGISTER_OF: Record<string, SponsorRecord["register"]> = { GB: "uk_sponsors", US: "us_h1b", NL: "nl_ind", CA: "ca_lmia" };

/**
 * APP-553 B2 · The facets' register and "apoio de visto" signals, and the visa state, from ONE source per row, so the tag
 * and the filter can never disagree:
 * - Worldwide rows: `facets.reg` (WorldJob.appReg, the same column the database filter and the counts read). The lookup only
 *   adds the register's name, date and count for the panel; without it a generic entry of that country's register stands in.
 * - SOJI / Tech rows (filtered in the browser): the lookup, kept to the job's own countries.
 */
export function finishVisa<R extends { source: string; company: string; facets?: JobFacets; fit?: { eligible: boolean; reasons: EligibilityReason[] } | null; elig?: CanApply | null }>(r: R, rights: Set<string> | null, lookup: SponsorLookup): R & { visa: VisaStatus | null } {
  const f = r.facets;
  if (!f) return { ...r, visa: null };
  const own = new Set(f.countries);
  let registers: SponsorRecord[];
  if (r.source === "world") {
    const c = f.countries[0];
    const found = lookup(r.company, f.city).filter((x) => x.country === c);
    registers = f.reg && c ? (found.length ? found : REGISTER_OF[c] ? [{ register: REGISTER_OF[c], country: c, date: "", count: null }] : []) : [];
  } else registers = lookup(r.company, f.city).filter((x) => own.has(x.country));
  const job = { countries: f.countries, worldwide: f.worldwide, ad: f.ad, registers };
  const facets: JobFacets = { ...f, reg: registers.length > 0, support: sponsorSignal(job) };
  let visa = visaStatusFor(job, rights);
  // R6: a register covers only its own country. When the role has offices in several countries, say which one it covers.
  const all = f.allCountries ?? f.countries;
  if (visa?.state === "sponsors" && f.ad !== "yes" && registers.length && all.length > 1) {
    const only = registers[0].country;
    visa = { ...visa, only, others: all.filter((c) => c !== only) };
  }
  return { ...r, facets, visa, ...(r.fit ? { fit: softenVisaBlock(r.fit, visa, f.ad) } : {}), ...(r.elig ? { elig: softenEligBlock(r.elig, visa, f.ad) } : {}) };
}

/** I11 for the posting's own country list (SOJI / Tech `canApply`): "country_no" alone, covered by the sponsorship → "check". */
export function softenEligBlock(elig: CanApply, visa: VisaStatus | null, ad: JobFacets["ad"]): CanApply {
  if (elig.status !== "no" || visa?.state !== "sponsors") return elig;
  const blockers = elig.reasons.filter((x) => x.kind === "country_no" || x.kind === "rules_excluded" || x.kind === "signup_no" || x.kind === "payout_no");
  const target = visa.only ?? visa.country ?? "";
  // Round 3: the ad's "yes" on a remote role restricted to one country does not soften (the visa need is not what blocks).
  const onlyCountry = blockers.length > 0 && blockers.every((x) => x.kind === "country_no" && x.allowed.includes(target) && !(ad === "yes" && x.allowed.length === 1));
  return onlyCountry ? { ...elig, status: "check" } : elig;
}

/**
 * Round 2 I11 (Lead): when the only thing in the way is the visa and the company sponsors for that country (ad or register),
 * the row must not say "não podes": the office-country / remote-region reasons stop blocking (they stay as notes) and the
 * visa tag says the rest. Language, level, workplace and "no sponsorship" keep blocking.
 */
export function softenVisaBlock(fit: { eligible: boolean; reasons: EligibilityReason[] }, visa: VisaStatus | null, ad: JobFacets["ad"]): { eligible: boolean; reasons: EligibilityReason[] } {
  if (visa?.state !== "sponsors") return fit;
  const covered = (cs?: string[]) => !cs?.length || cs.includes(visa.only ?? visa.country ?? "") || (ad === "yes" && !visa.only);
  // Round 3: an office country the person may not work in (the visa need) and an older "no sponsorship" fact (the column
  // signal says otherwise) stop blocking. A remote role restricted to other countries keeps blocking: a visa does not let
  // the person work remotely from where they live.
  const reasons = fit.reasons.map((x) => ((x.code === "office_country" && x.blocking && covered(x.countries)) || (x.code === "no_sponsorship" && x.blocking && ad !== "no") ? { ...x, blocking: false } : x));
  return { eligible: !reasons.some((x) => x.blocking), reasons };
}
