import { describeLocation, countryCode } from "@/lib/location";
import { getLanguageFacet } from "@/lib/job-facets";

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
  | { kind: "language_ok"; language: string }
  | { kind: "language_missing"; language: string };
export type Eligibility = { status: EligibilityStatus; reasons: EligibilityReason[]; excerpt: string | null };

export type EligJob = { location: string; remote: boolean; languages: string[] };
export type EligProfile = { country: string | null; workAuth: { country: string }[]; languages: { code: string }[] };

export function eligibility(job: EligJob, p: EligProfile): Eligibility {
  const reasons: EligibilityReason[] = [];
  let status: EligibilityStatus = "ok";
  const info = describeLocation(job.location, job.remote, "en");
  const mine = new Set([p.country, ...p.workAuth.map((w) => w.country)].filter((c): c is string => !!c));

  if (info.worldwide) reasons.push({ kind: "worldwide" });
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
