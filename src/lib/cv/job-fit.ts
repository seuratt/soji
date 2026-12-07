import { getLanguageFacet } from "@/lib/job-facets";
import { FIELD_TO_JOB_CATEGORIES } from "./fields";
import { WORLDWIDE, isTargetField } from "./constants";
import { DOMAIN_CATS, ROLE_CATEGORIES, eligibleCodes, type MatchJob } from "./match";
import type { CvPrefs } from "./prefs";
import { coreHits, coreTerms, differentWork, profileTerms, termCounts } from "./relevance";

/**
 * A quick, rule-based read of one open role against one CV (free check). No AI. It states only what the posting lists
 * (country, language, profession) and which of its words the CV uses; it never says a skill is or is not demonstrated.
 */
export type JobFit = {
  /** "open": the role lists the person's country or is worldwide; "closed": it does not; "unknown": no country given. */
  country: { state: "open" | "closed" | "unknown" };
  /** Language codes the title asks for besides English. "ok": the person has them; "missing": their answers do not; "check": nothing to compare. */
  language: { state: "none" | "ok" | "missing" | "check"; codes: string[] };
  /** The role needs a profession: "ok" when it is the person's own field, "other" when it is not. */
  field: { state: "none" | "ok" | "other" };
  role: { state: "close" | "different" | "unclear" };
  /** The posting's most repeated specific words, split by whether the CV uses them. Null for a CV not written in English. */
  terms: { present: string[]; missing: string[] } | null;
};

export type JobFitInput = {
  /** `company`: its words are left out of the posting's repeated words (a posting repeats its own name). */
  job: Pick<MatchJob, "location" | "remote" | "categories" | "languages"> & { title: string; description: string; company?: string };
  cvText: string;
  cvLanguage: string;
  /** ISO code of the person's country. */
  country: string;
  targetField: string;
  prefs?: CvPrefs | null;
};

const TERMS_EACH = 6;
/** Words that fill a posting's boilerplate ("What you'll do", "what excellent work looks like") and say nothing about the work. */
const BOILERPLATE = new Set("what world look looks like need needs make makes makes would could should well just only other each both many much very part parts ideal days week weeks hour hours hourly paid rate rates applying application apply flexible schedule start starting based help helps helping works working own across around within among without whether always never every something anything everything someone anyone".split(" "));

export function jobFit(i: JobFitInput): JobFit {
  const { job, prefs } = i;
  const countries = [...new Set([i.country, ...(prefs?.countries ?? [])])].filter((c) => c && c !== WORLDWIDE);

  const codes = job.remote ? eligibleCodes({ ...job, id: "", company: "", contractType: "", salaryMax: null, salaryMin: null }) : null;
  const country: JobFit["country"] = !job.remote ? { state: "unknown" } : codes === null ? { state: "open" } : countries.length === 0 ? { state: "unknown" } : { state: countries.some((c) => codes.has(c)) ? "open" : "closed" };

  const required = job.languages.map((s) => getLanguageFacet(s)?.code).filter((c): c is string => !!c && c !== "en");
  const have: string[] = prefs ? (prefs.languages as string[]) : [i.cvLanguage];
  const language: JobFit["language"] = required.length === 0 ? { state: "none", codes: [] } : { state: !prefs && i.cvLanguage === "en" ? "check" : required.every((c) => have.includes(c)) ? "ok" : prefs ? "missing" : "check", codes: required };

  const fieldCats = isTargetField(i.targetField) ? FIELD_TO_JOB_CATEGORIES[i.targetField] : [];
  const jobDomains = job.categories.filter((c) => DOMAIN_CATS.includes(c));
  const own = new Set([...fieldCats, ...(prefs?.roleTypes ?? []).filter((r) => r !== "domain_expert").flatMap((r) => ROLE_CATEGORIES[r])]);
  const field: JobFit["field"] = jobDomains.length === 0 ? { state: "none" } : { state: jobDomains.some((c) => own.has(c)) ? "ok" : "other" };

  const core = coreTerms(i.cvText);
  const role: JobFit["role"] = differentWork(core, job.title) ? { state: "different" } : coreHits(core, job.title) > 0 ? { state: "close" } : { state: "unclear" };

  let terms: JobFit["terms"] = null;
  if (i.cvLanguage === "en") {
    const mine = profileTerms(i.cvText);
    const own = new Set(termCounts(job.company ?? "").keys());
    const ranked = [...termCounts(`${job.title}\n${job.title}\n${job.description}`)].filter(([stem, v]) => v.n >= 2 && !own.has(stem) && !BOILERPLATE.has(stem) && !BOILERPLATE.has(v.form)).sort((a, b) => b[1].n - a[1].n).slice(0, 16);
    terms = {
      present: ranked.filter(([stem]) => mine.has(stem)).slice(0, TERMS_EACH).map(([, v]) => v.form),
      missing: ranked.filter(([stem]) => !mine.has(stem)).slice(0, TERMS_EACH).map(([, v]) => v.form),
    };
  }
  return { country, language, field, role, terms };
}
