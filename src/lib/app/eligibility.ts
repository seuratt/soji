import { z } from "zod";
import { describeLocation, countryCode } from "@/lib/location";
import { getLanguageFacet } from "@/lib/job-facets";
import { COUNTRY_CODES, isCountry } from "@/lib/cv/countries";

/**
 * "Can I apply?" for a job and a profile (spec §9.4, APP-080). No AI: the job's own location and title.
 * Never claims a guarantee: "ok" means nothing in the ad rules the person out. The excerpt quoted is the ad's own location text.
 */
export type EligibilityStatus = "ok" | "check" | "no";
export type EligibilityReason =
  | { kind: "worldwide" }
  | { kind: "country_ok"; country: string }
  | { kind: "country_no"; allowed: string[] }
  | { kind: "country_unknown" }
  | { kind: "residence_check" }
  | { kind: "credential_check" }
  | { kind: "language_ok"; language: string }
  | { kind: "language_missing"; language: string }
  | { kind: "rules_excluded"; country: string }
  | { kind: "signup_no"; allowed: string[] }
  | { kind: "payout_no"; allowed: string[] };
export type Eligibility = { status: EligibilityStatus; reasons: EligibilityReason[]; excerpt: string | null };

export type EligJob = { location: string; remote: boolean; languages: string[]; countryScopeKnown?: boolean };
export type EligProfile = { country: string | null; workAuth: { country: string }[]; languages: { code: string }[] };

export function eligibility(job: EligJob, p: EligProfile): Eligibility {
  const reasons: EligibilityReason[] = [];
  let status: EligibilityStatus = "ok";
  const info = describeLocation(job.location, job.remote, "en");
  const mine = new Set([p.country, ...p.workAuth.map((w) => w.country)].filter((c): c is string => !!c));

  if (job.countryScopeKnown === false) {
    reasons.push({ kind: "residence_check" });
    status = "check";
  } else if (info.worldwide) reasons.push({ kind: "worldwide" });
  else {
    const allowed = info.countries.map((n) => countryCode(n)).filter((c): c is string => !!c);
    const hit = allowed.find((c) => mine.has(c));
    if (hit) reasons.push({ kind: "country_ok", country: hit });
    else if (!mine.size || !allowed.length) {
      reasons.push({ kind: "country_unknown" });
      status = "check";
    } else {
      reasons.push({ kind: "country_no", allowed });
      status = "no";
    }
  }

  const have = new Set(p.languages.map((l) => l.code));
  for (const slug of job.languages) {
    const code = getLanguageFacet(slug)?.code;
    if (!code || code === "en") continue; // English is the working language of almost every ad; the profile level is a matching factor, not a block
    if (have.has(code)) reasons.push({ kind: "language_ok", language: code });
    else {
      reasons.push({ kind: "language_missing", language: code });
      if (status === "ok") status = "check";
    }
  }
  const excerpt = job.location?.trim() ? job.location.trim().slice(0, 240) : null;
  return { status, reasons, excerpt };
}

/** Conditions the platform must still confirm: shown as notes, they never lower the status (Pedro, 2026-11-25, rule "misto"). */
export type CanApplyNote = "authorization" | "signup" | "payment";
export type CanApplyJob = EligJob & { meta: unknown; adRequirements?: AdRequirements };
export type CanApplyProfile = { country: string | null; workAuth: unknown; languages: unknown };
export type CanApply = Eligibility & { notes: CanApplyNote[] };

const isoCountry = z.string().regex(/^[A-Z]{2}$/);
/** Platform rules reviewed by the team (job.meta.applicationRules), with their source and date (APP-246). */
export const rulesSchema = z.object({
  source: z.string().url().regex(/^https?:\/\//),
  checkedAt: z.string().date(),
  residence: z.array(isoCountry).optional(),
  excluded: z.array(isoCountry).default([]),
  authorization: isoCountry.nullable().optional(),
  languages: z.array(z.string()).optional(),
  payoutCountries: z.array(isoCountry).optional(),
  signupCountries: z.array(isoCountry).optional(),
  rateOrigin: z.enum(["listing", "platform", "estimate"]).optional(),
});
export const reviewedRules = (meta: unknown) => {
  const parsed = z.object({ applicationRules: rulesSchema }).safeParse(meta);
  return parsed.success ? parsed.data.applicationRules : null;
};

const asList = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/**
 * "Can I apply?" for every App screen (jobs list, job panel, preparation, home, weekly selection). The ad decides country and
 * language; reviewed platform rules (job.meta.applicationRules) can only rule a person out. Unreviewed conditions become notes.
 */
export function canApply(job: CanApplyJob, profile: CanApplyProfile, opts: { platform?: boolean } = {}): CanApply {
  // Employer roles (Tech & Startups) have no platform sign-up or payout to confirm.
  const platformNotes: CanApplyNote[] = opts.platform === false ? [] : ["authorization", "signup", "payment"];
  const prof: EligProfile = {
    country: profile.country,
    workAuth: asList<{ country?: string }>(profile.workAuth).filter((w): w is { country: string } => typeof w?.country === "string"),
    languages: asList<{ code?: string }>(profile.languages).filter((l): l is { code: string } => typeof l?.code === "string"),
  };
  const base = eligibility(job, prof);
  const r = reviewedRules(job.meta);
  if (!r) return applyAdRequirements({ ...base, notes: platformNotes }, job.adRequirements, prof.country);
  const country = prof.country?.toUpperCase() ?? null;
  const mine = new Set([country, ...prof.workAuth.map((w) => w.country.toUpperCase())].filter((c): c is string => !!c));
  const COUNTRY = new Set(["worldwide", "country_ok", "country_no", "country_unknown", "residence_check"]);
  const reasons: EligibilityReason[] = r.residence ? base.reasons.filter((x) => !COUNTRY.has(x.kind)) : [...base.reasons];
  if (r.residence) {
    // Reviewed residence is where the person lives; a work permit elsewhere does not count (APP-246).
    reasons.unshift(!country ? { kind: "country_unknown" } : r.residence.includes(country) ? { kind: "country_ok", country } : { kind: "country_no", allowed: r.residence });
  }
  const have = new Set(prof.languages.map((l) => l.code));
  for (const lang of r.languages ?? []) {
    const code = getLanguageFacet(lang)?.code ?? lang;
    if (code === "en" || have.has(code) || reasons.some((x) => x.kind === "language_missing" && x.language === code)) continue;
    reasons.push({ kind: "language_missing", language: code });
  }
  if (country && r.excluded.includes(country)) reasons.push({ kind: "rules_excluded", country });
  if (country && r.signupCountries && !r.signupCountries.includes(country)) reasons.push({ kind: "signup_no", allowed: r.signupCountries });
  if (country && r.payoutCountries && !r.payoutCountries.includes(country)) reasons.push({ kind: "payout_no", allowed: r.payoutCountries });
  const NO = new Set(["country_no", "rules_excluded", "signup_no", "payout_no"]);
  const CHECK = new Set(["country_unknown", "residence_check", "language_missing"]);
  const status: EligibilityStatus = reasons.some((x) => NO.has(x.kind)) ? "no" : reasons.some((x) => CHECK.has(x.kind)) ? "check" : "ok";
  const notes: CanApplyNote[] = [];
  if (r.authorization === undefined || (r.authorization && !mine.has(r.authorization))) notes.push("authorization");
  if (!r.signupCountries) notes.push("signup");
  if (!r.payoutCountries) notes.push("payment");
  return applyAdRequirements({ ...base, status, reasons, notes }, job.adRequirements, country);
}


type AdRequirements = {
  residence?: { countries: string[]; excerpt: string };
  credential?: string;
};

const foldCountry = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const residenceNames = new Map(
  ["pt", "es"].flatMap((locale) => {
    const names = new Intl.DisplayNames(locale, { type: "region" });
    return COUNTRY_CODES.map((code) => [foldCountry(names.of(code) ?? code), code] as const);
  }),
);
const residenceCode = (name: string) => isCountry(name) ? name : countryCode(name) ?? residenceNames.get(foldCountry(name));

/** Read explicit requirements from the ad, independently of the ATS location (which may simply say Remote). */
export function readAdRequirements(description: string | null | undefined): AdRequirements | undefined {
  if (!description) return undefined;
  const residence = /^(?:(?:current )?residence (?:in|within) |(?:applicants? |candidates? |you )?must (?:currently )?(?:reside|live|be based) in |resid[eê]ncia (?:atual )?(?:em|no|na) |(?:[ée] obrigat[oó]rio )?residir (?:em|no|na|en) |residencia (?:actual )?en )(.+)$/i;
  const medicalCredential = /^(?:registered status as (?:a )?(?:physician|doctor) with (?:a )?(?:current |valid |active )?(?:medical )?licen[cs]e|(?:a )?(?:current|valid|active) medical licen[cs]e(?: (?:is )?required)?|(?:you )?must (?:hold|have) (?:a )?(?:(?:current|valid|active) )?medical licen[cs]e)(?:[.!]|$)/i;
  const result: AdRequirements = {};
  for (const raw of description.split(/\r?\n/)) {
    const line = raw.replace(/^[\s#*•–\-]+/, "").replace(/\*\*/g, "").trim();
    if (!result.residence) {
      const match = /\b(?:preferred|preferable|desirable|nice to have|preferencial)\b/i.test(line) ? null : line.match(residence);
      if (match) {
        const parts = match[1]!.replace(/[.;!]+$/, "").split(/\s*,\s*|\s+(?:or|ou|o)\s+/i).filter(Boolean);
        const codes = parts.map(residenceCode);
        // A partial parse must never exclude an applicant from the recognised part of an ambiguous list.
        result.residence = { countries: codes.every(Boolean) ? [...new Set(codes as string[])] : [], excerpt: line.slice(0, 240) };
      }
    }
    if (!result.credential && medicalCredential.test(line)) result.credential = line.slice(0, 240);
    if (result.residence && result.credential) break;
  }
  return result.residence || result.credential ? result : undefined;
}

function applyAdRequirements(base: CanApply, requirements: AdRequirements | undefined, country: string | null): CanApply {
  if (!requirements) return base;
  const { residence, credential } = requirements;
  let { status, excerpt } = base;
  let reasons = [...base.reasons];
  if (residence) {
    const code = country?.toUpperCase();
    if (status !== "no") {
      reasons = reasons.filter((reason) => !["worldwide", "country_ok", "country_unknown", "residence_check"].includes(reason.kind));
      if (!code || !residence.countries.length) {
        reasons.unshift({ kind: "residence_check" });
        status = "check";
      } else if (!residence.countries.includes(code)) {
        reasons.unshift({ kind: "country_no", allowed: residence.countries });
        status = "no";
      } else {
        reasons.unshift({ kind: "country_ok", country: code });
        status = reasons.some((reason) => reason.kind === "language_missing") ? "check" : "ok";
      }
      excerpt = residence.excerpt;
    }
  }
  if (credential && status !== "no") {
    reasons.push({ kind: "credential_check" });
    status = "check";
    excerpt = credential;
  }
  return { ...base, status, reasons, excerpt };
}

/** For Worldwide roles, the office is not proof of where the applicant must live. */
export function explicitAdEligibility(requirements: AdRequirements | undefined, country: string | null): CanApply | null {
  return requirements ? applyAdRequirements({ status: "ok", reasons: [], notes: [], excerpt: null }, requirements, country) : null;
}
