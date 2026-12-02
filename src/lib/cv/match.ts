import { getActiveJobs } from "@/lib/jobs";
import { describeLocation, countryCode } from "@/lib/location";
import { getLanguageFacet } from "@/lib/job-facets";
import { FIELD_TO_JOB_CATEGORIES } from "./fields";
import { WORLDWIDE, isTargetField, type RoleType } from "./constants";
import type { CvPrefs } from "./prefs";
import { profileTerms, relevancePoints, subjectMismatch } from "./relevance";
import { AI_COMPANY, isAiCompany } from "./ai-company";

/**
 * SOJI job matching (spec 18.4): deterministic, no AI, on the server.
 * Hard filters: open, remote, eligible for a chosen country (or worldwide), no language the person does not have.
 * Score 0-100: goal 35 · role 25 · country 20 · language 10 · type 5 · pay floor 5.
 * A job counts as a match at 50+ AND when it fits at least one chosen role (a high score from goal + country alone is not a match).
 * Also a hard filter: a role that needs a profession (medicine, law, code...) only shows to people from that field
 * (the CV's field, or a profession-specific role they picked such as "Software & IT").
 */
export const MATCH_MIN = 50;

/** AI-training platforms and labs (./ai-company) count as "AI training & RLHF" whatever the title says. */
export { isAiCompany };
const AI_CATS = ["data-collection-annotation", "ai-evaluator", "ai-safety-red-teaming", "ai-ml-data-science"];
/** Expert fields a "domain expert" may come from (plus the CV's own field). */
const EXPERT_CATS = ["software-engineering", "engineering-science", "healthcare-medicine", "mental-health-psychology", "legal", "finance-accounting", "ai-ml-data-science", "education"];

/** Categories that need a specific profession (a psychiatry role is not for a translator). */
export const DOMAIN_CATS = [...EXPERT_CATS, "robotics", "defense-public-safety", "design-creative", "sales-marketing", "consulting-business", "recruiting-hr"];

export const ROLE_CATEGORIES: Record<RoleType, string[]> = {
  annotation: ["data-collection-annotation"],
  rlhf: ["ai-evaluator", "ai-safety-red-teaming"],
  domain_expert: EXPERT_CATS,
  language: ["languages-translation"],
  writing_review: ["writing-editing"],
  data_qa: ["data-collection-annotation", "ai-evaluator"],
  support: ["admin-support"],
  writing: ["writing-editing"],
  software_it: ["software-engineering", "ai-ml-data-science"],
  design: ["design-creative"],
  admin_va: ["admin-support"],
  sales_marketing: ["sales-marketing"],
  operations: ["consulting-business", "recruiting-hr"],
};

/**
 * APP-551 · Role types the person picks by kind of work (AI training, writing review) reach a job through its board
 * categories, which are coarse ("Principal, Executive Communications" sits in writing-editing, "Red Team Lead" in
 * ai-safety-red-teaming). Such a role type keeps a job only with proof in its title, or when the company is an AI-training
 * platform (their categories are curated). Folded, lower-case titles.
 */
const AI_WORK = /\b(ai (trainer|tutor|rater|evaluator|reviewer|annotator|writer|specialist|data|model|red[- ]team(er|ing)?)|rlhf|annotat|label(l)?(ing|er)|data (specialist|annotator|contributor|labeler)|prompt (engineer|writer|specialist)|model (evaluat|trainer|training)|llm|(ai|llm|model) red[- ]team|red[- ]team(er|ing)? (for |of )?(ai|llm|models?)|search quality|quality rater|response (evaluat|review)|transcri)/;
const WRITING_WORK = /\b(writer|writing|editor|editorial|copy ?(writer|editor|edit)|copywrit|proofread|review(er|ing)?\b|content (writer|editor|reviewer|moderat|specialist|strategist)|redat|redact|revisor|technical writ|documentation|translat|linguist|journalis|grammar|fact[- ]check)/;
export const ROLE_TITLE_PROOF: Partial<Record<RoleType, RegExp>> = { rlhf: AI_WORK, annotation: AI_WORK, data_qa: AI_WORK, writing_review: WRITING_WORK, writing: WRITING_WORK };
const foldTitle = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * QA R2-I4 · "Evaluator", "rater", "reviewer" are AI-training work only next to an AI context ("AI Evaluator", "Search
 * Rater", "LLM Response Reviewer"); "Credit Evaluator" and "Mortgage Evaluator" are not.
 */
const AI_EVAL = /\b(evaluat\w*|raters?|reviewers?|avaliador(a|es)?|evaluador(a|es)?)\b/;
export const AI_CONTEXT = /\b(ai|ia|llm|models?|search|data|dados|annotation|linguistic|response|rlhf|prompt|chatbot|generative|genai)\b/;
/** Engineering titles are never AI-training work, not even at an AI-training platform (QA I5, R2-M5). */
const AI_ENGINEERING = /\b(engineer|developer|scientist|architect|technical staff)\b/;
/** 02/12 (FWC-M1): managing or directing the work is not doing it ("Product Manager, Labeling & Annotation"). */
const AI_MANAGEMENT = /\b(product|program|programme|project|engineering|account|marketing|sales|operations)\s+manag\w*|\b(director|head of|vice president|vp|chief)\b/;

/** Does a job reached through `role` prove it in its title (or come from an AI-training platform)? Roles without a rule: yes. */
export function roleProof(role: RoleType, title: string, company = ""): boolean {
  const rx = ROLE_TITLE_PROOF[role];
  if (!rx) return true;
  const t = foldTitle(title);
  if (rx === AI_WORK && (AI_ENGINEERING.test(t) || AI_MANAGEMENT.test(t))) return false;
  if (AI_COMPANY.test(company)) return true;
  if (rx === AI_WORK) return rx.test(t) || (AI_EVAL.test(t) && AI_CONTEXT.test(t));
  return rx.test(t);
}

/** The shown score never passes 100 (the CV relevance points only order the list). */
export const MATCH_MAX = 100;

const PAY_FLOOR_USD: Record<string, number> = { "10": 10, "20": 20, "35": 35 };
const TYPE_OF: Record<string, string[]> = { CONTRACT: ["contract"], FREELANCE: ["contract"], PART_TIME: ["part_time"], FULL_TIME: ["full_time"] };

export type MatchJob = {
  id: string;
  company: string;
  location: string;
  remote: boolean;
  contractType: string;
  salaryMax: number | null;
  salaryMin: number | null;
  categories: string[];
  /** language slugs from the title ("portuguese") */
  languages: string[];
  /** Title and short texts, when known: used only to order roles by how close they are to the person's CV. */
  translation?: { title?: string; summary?: string; description?: string } | null;
  /** English title (the CV is written in English, whatever the page language). */
  enTitle?: string;
};

/** Which factors scored, for the "why it fits" line. Never a factor that did not score. */
export type MatchReason = { goal?: "ai" | "remote"; role?: RoleType; country?: "worldwide" | string; language?: string; type?: boolean; pay?: boolean };
export type Match<J> = { job: J; score: number; reason: MatchReason; /** Order key: the score with the CV points above 100. */ rank?: number };

/** ISO codes of the countries a remote job is open to; null = worldwide. */
export function eligibleCodes(job: MatchJob): Set<string> | null {
  const info = describeLocation(job.location, job.remote, "en");
  if (info.worldwide) return null;
  return new Set(info.countries.map((n) => countryCode(n)).filter((c): c is string => !!c));
}

export function scoreJob<J extends MatchJob>(job: J, prefs: CvPrefs, targetField: string, terms?: Set<string>): Match<J> | null {
  if (!job.remote) return null;

  // Country: hard filter.
  const codes = eligibleCodes(job);
  const anywhere = prefs.countries.includes(WORLDWIDE);
  let country: MatchReason["country"];
  let countryPts = 0;
  if (codes === null) {
    country = "worldwide";
    countryPts = 20;
  } else {
    const hit = prefs.countries.find((c) => codes.has(c));
    if (hit) {
      country = hit;
      countryPts = 20;
    } else if (!anywhere) return null;
    // "Anywhere" with a restricted role: it can still fit, but the person has to check they qualify, so fewer points and no country reason.
    else countryPts = 10;
  }

  // Language: hard filter on a required non-English language; otherwise English is assumed.
  const required = job.languages.map((s) => getLanguageFacet(s)?.code).filter((c): c is string => !!c && c !== "en");
  let language: string | undefined;
  let langPts = 0;
  if (required.length > 0) {
    const have = required.find((c) => (prefs.languages as string[]).includes(c));
    if (!have) return null;
    language = have;
    langPts = 10;
  } else if (prefs.languages.includes("en") || prefs.englishLevel) {
    langPts = prefs.englishLevel === "basic" ? 3 : prefs.englishLevel === "good" ? 7 : 10;
    if (langPts >= 7) language = "en";
  }

  // Profession: hard filter.
  const fieldCats = isTargetField(targetField) ? FIELD_TO_JOB_CATEGORIES[targetField] : [];
  const jobDomains = job.categories.filter((c) => DOMAIN_CATS.includes(c));
  if (jobDomains.length > 0) {
    const own = new Set([...fieldCats, ...prefs.roleTypes.filter((r) => r !== "domain_expert").flatMap((r) => ROLE_CATEGORIES[r])]);
    if (!jobDomains.some((c) => own.has(c))) return null;
  }

  // Subject: a title about something the CV never mentions is a role for someone else (needs the CV text to judge).
  if (terms && terms.size > 0 && subjectMismatch(terms, job.enTitle ?? job.translation?.title ?? "")) return null;

  // Goal.
  const isAi = AI_COMPANY.test(job.company) || job.categories.some((c) => AI_CATS.includes(c));
  let goal: MatchReason["goal"];
  let goalPts = 0;
  if (prefs.goal === "ai_training") {
    if (isAi) [goal, goalPts] = ["ai", 35];
  } else if (prefs.goal === "remote_general") [goal, goalPts] = ["remote", isAi ? 25 : 35];
  else [goal, goalPts] = [isAi ? "ai" : "remote", 35];

  // Role: the first chosen role whose categories the job is in. A domain expert also matches their own field.
  // APP-551: a kind-of-work role (AI training, writing review) needs proof in the title (`roleProof`).
  const title = job.enTitle ?? job.translation?.title ?? "";
  const role = prefs.roleTypes.find((r) => {
    const cats = r === "domain_expert" ? [...new Set([...ROLE_CATEGORIES[r], ...fieldCats])] : ROLE_CATEGORIES[r];
    return job.categories.some((c) => cats.includes(c)) && roleProof(r, title, job.company);
  });
  const rolePts = role ? 25 : 0;

  const type = prefs.jobTypes.some((t) => (TYPE_OF[job.contractType] ?? []).includes(t));
  const floor = PAY_FLOOR_USD[prefs.payFloorBand ?? ""];
  const top = job.salaryMax ?? job.salaryMin;
  const pay = floor !== undefined && top !== null && top >= floor;

  const score = goalPts + rolePts + countryPts + langPts + (type ? 5 : 0) + (pay ? 5 : 0);
  if (score < MATCH_MIN || !role) return null;
  // Past every filter: the person's own CV words only decide the order inside the list.
  const t = job.translation;
  const cv = terms ? relevancePoints(terms, job.enTitle ?? t?.title ?? "", `${t?.summary ?? ""} ${t?.description ?? ""}`) : 0;
  // APP-551: the shown score is out of 100; `rank` keeps the CV points for the order inside the list.
  return { job, score: Math.min(MATCH_MAX, score + cv), rank: score + cv, reason: { goal, role, country, language, type: type || undefined, pay: pay || undefined } };
}

/** Matches, best first; ties keep the input order (featured, then newest), so the order is stable. */
export function matchJobs<J extends MatchJob>(jobs: J[], prefs: CvPrefs, targetField: string, profileText?: string | null): Match<J>[] {
  const terms = profileText ? profileTerms(profileText) : undefined;
  return jobs
    .map((job, i) => ({ m: scoreJob(job, prefs, targetField, terms), i }))
    .filter((x): x is { m: Match<J>; i: number } => !!x.m)
    .sort((a, b) => (b.m.rank ?? b.m.score) - (a.m.rank ?? a.m.score) || a.i - b.i)
    .map((x) => x.m);
}

/** Open SOJI roles for a request, in the given language. `early`: also jobs still in SOJI Pro early access (Pro only). */
export async function sojiMatches(prefs: CvPrefs, targetField: string, locale: string, profileText?: string | null, opts: Parameters<typeof getActiveJobs>[1] = {}) {
  return matchJobs(await getActiveJobs(locale, opts), prefs, targetField, profileText);
}
