import { getActiveJobs } from "@/lib/jobs";
import { eligibility } from "@/lib/app/eligibility";
import { ALERT_COUNTRY_OPTIONS } from "@/lib/alerts";
import { JOB_CATEGORIES } from "@/lib/job-taxonomy";

/**
 * The founder-list sample (council 2026-11-16, Hormozi): right after confirming, the person picks a country and a field and
 * sees 3 open jobs that the ad itself opens to that country. No AI, nothing stored. Same eligibility check as SOJI Pro, without
 * the language part (we do not know the person's languages here).
 */
export const SAMPLE_SIZE = 3;
export const SAMPLE_COUNTRIES: readonly string[] = ALERT_COUNTRY_OPTIONS.map((c) => c.iso);
export const SAMPLE_FIELDS: readonly string[] = JOB_CATEGORIES.map((c) => c.slug);

export type SampleJob = { slug: string; title: string; company: string; reach: "country" | "worldwide" };

type Candidate = { slug: string; company: string; location: string; remote: boolean; categories: string[]; title: string };

/** Pure part: country-specific openings first, then worldwide ones, newest first within each (input order). */
export function pickSample(jobs: Candidate[], country: string | null, field: string | null, n = SAMPLE_SIZE): SampleJob[] {
  const out: (SampleJob & { i: number })[] = [];
  jobs.forEach((j, i) => {
    if (!j.remote || (field && !j.categories.includes(field))) return;
    const e = eligibility({ location: j.location, remote: j.remote, languages: [] }, { country, workAuth: [], languages: [] });
    if (e.status !== "ok") return;
    out.push({ slug: j.slug, title: j.title, company: j.company, reach: e.reasons.some((r) => r.kind === "country_ok") ? "country" : "worldwide", i });
  });
  // One job per company first, so the 3 are not the same platform when others exist.
  const sorted = out.sort((a, b) => (a.reach === b.reach ? a.i - b.i : a.reach === "country" ? -1 : 1));
  const picked: typeof out = [];
  for (const x of sorted) if (picked.length < n && !picked.some((p) => p.company === x.company)) picked.push(x);
  for (const x of sorted) if (picked.length < n && !picked.includes(x)) picked.push(x);
  return picked.map((x) => ({ slug: x.slug, title: x.title, company: x.company, reach: x.reach }));
}

export async function sampleJobs(locale: string, country: string | null, field: string | null): Promise<SampleJob[]> {
  const iso = country && SAMPLE_COUNTRIES.includes(country) ? country : null;
  const f = field && SAMPLE_FIELDS.includes(field) ? field : null;
  const jobs = await getActiveJobs(locale);
  return pickSample(
    jobs.map((j) => ({ slug: j.slug, company: j.company, location: j.location, remote: j.remote, categories: j.categories, title: j.translation?.title ?? j.enTitle })),
    iso,
    f,
  );
}
