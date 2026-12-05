import { jobFit, type JobFit } from "@/lib/cv/job-fit";
import { eligibleCodes, scoreJob, type MatchJob } from "@/lib/cv/match";
import { profileTerms } from "@/lib/cv/relevance";
import { suggestRoles } from "@/lib/cv/role-suggest";
import { detectLanguage } from "@/lib/cv/lang";
import { isCountry } from "@/lib/cv/countries";
import { ROLE_TYPES, WORK_LANGUAGES, WORLDWIDE, type TargetField } from "@/lib/cv/constants";
import type { CvPrefs } from "@/lib/cv/prefs";
import { detectLanguages, getLanguageFacet } from "@/lib/job-facets";

/**
 * "Your match with this job" (IDEIAS_MARKETING_DO_CONSELHO_2026-12-05 §2). Deterministic, no AI: the CV Review's own rules
 * (lib/cv/job-fit.ts for this one role, lib/cv/match.ts for "X more jobs"), fed with what can be read from the CV text and the
 * country the visitor picks. Pure functions: nothing here reads a database or keeps the CV.
 */

const fold = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9+#.\- ]+/g, " ").replace(/\s+/g, " ")} `;

/** Words that point at each CV field (lib/cv/constants TARGET_FIELDS). English, Portuguese and Spanish, accent-free. */
const FIELD_WORDS: [TargetField, string[]][] = [
  ["healthcare", ["physician", "nurse", "nursing", "clinical", "hospital", "patient", "pharmac", "medicine", "enfermeir", "medico", "doctor of medicine"]],
  ["legal", ["lawyer", "attorney", "paralegal", "law firm", "legal counsel", "litigation", "advogad", "abogad", "juridic"]],
  ["finance_accounting", ["accountant", "accounting", "cpa", "financial analyst", "bookkeep", "auditor", "contabil", "tax return"]],
  ["software_engineering", ["software", "developer", "programmer", "javascript", "typescript", "python", "react", "backend", "frontend", "devops", "kubernetes"]],
  ["data_science_ml", ["machine learning", "data scien", "deep learning", "pytorch", "tensorflow", "nlp", "computer vision", "statistical model"]],
  ["stem_science", ["physics", "chemistry", "biology", "mathematic", "laboratory", "phd", "mechanical engineer", "electrical engineer", "civil engineer"]],
  ["languages_translation", ["translat", "interpret", "linguist", "localization", "localisation", "tradu", "subtitl"]],
  ["writing_editing", ["copywrit", "editor", "journalis", "content writer", "proofread", "redator", "redactor", "copy edit"]],
  ["education", ["teacher", "teaching", "tutor", "lecturer", "curriculum", "professor", "docente", "classroom"]],
  ["customer_support", ["customer support", "customer service", "help desk", "helpdesk", "zendesk", "call center", "atendimento", "soporte"]],
  ["creative_media", ["designer", "figma", "illustrat", "photograph", "video edit", "graphic design", "motion design", "ui design"]],
];

/** The CV field with the most distinct hits (two at least), or "" when the CV does not point clearly at one. */
export function inferField(text: string): TargetField | "" {
  const t = fold(text);
  let best: TargetField | "" = "";
  let bestHits = 1;
  for (const [field, list] of FIELD_WORDS) {
    const hits = list.filter((w) => t.includes(w.length <= 3 ? ` ${w} ` : w)).length;
    if (hits > bestHits) [best, bestHits] = [field, hits];
  }
  return best;
}

/**
 * Wizard answers the CV Review would ask for, read from the CV instead: roles from its words, languages from the language it is
 * written in and the languages it names, the one country the visitor picked ("WW" = anywhere). Goal "both": the card is about
 * this role, not about AI training only.
 */
export function cardPrefs(text: string, country: string): CvPrefs {
  const roleTypes = suggestRoles(text, [], ROLE_TYPES, 3, 2);
  const roles = roleTypes.length ? roleTypes : suggestRoles(text, [], ROLE_TYPES, 2, 1);
  const cvLang = detectLanguage(text);
  const named = detectLanguages(text).map((s) => getLanguageFacet(s)?.code).filter((c): c is string => !!c);
  const all = [...new Set([cvLang, ...named])].filter((c): c is (typeof WORK_LANGUAGES)[number] => (WORK_LANGUAGES as readonly string[]).includes(c));
  return {
    goal: "both",
    roleTypes: roles,
    countries: isCountry(country) ? [country] : [WORLDWIDE],
    languages: all,
    englishLevel: all.includes("en") ? "good" : null,
    hoursBand: null,
    jobTypes: [],
    platformExperience: null,
    payFloorBand: null,
  };
}

/** The role, as the card reads it. `officeCodes`: where a hybrid/on-site role's office is (empty for remote roles). */
export type CardJob = {
  title: string;
  /** Left out of the posting's repeated words. */
  company?: string;
  description: string;
  location: string;
  remote: boolean;
  categories: string[];
  languages: string[];
  officeCodes: string[];
};

export type CardFit = JobFit & {
  /** A remote role open to every country (jobFit says "open" for it and for one that lists the country). */
  worldwide: boolean;
  /** Countries a remote role is limited to (empty when worldwide or when the posting names none). */
  listed: string[];
  office: { state: "here" | "abroad" | "unknown"; codes: string[] } | null;
};

/**
 * The CV Review's one-role check, plus the office country for a hybrid/on-site role (there it is where you work, not a list).
 * The "kind of work" reading compares English words of the CV with the English title: for a CV in another language it makes no
 * claim either way ("unclear").
 */
export function cardFit(job: CardJob, cvText: string, country: string, prefs: CvPrefs, targetField: string): CardFit {
  const cvLanguage = detectLanguage(cvText);
  const raw = jobFit({ job, cvText, cvLanguage, country: isCountry(country) ? country : "", targetField, prefs });
  const fit: JobFit = cvLanguage === "en" ? raw : { ...raw, role: { state: "unclear" } };
  if (job.remote) {
    const codes = eligibleCodes({ ...job, id: "", company: "", contractType: "", salaryMax: null, salaryMin: null });
    return { ...fit, worldwide: codes === null, listed: codes ? [...codes] : [], office: null };
  }
  const codes = job.officeCodes;
  const state = !codes.length || !isCountry(country) ? "unknown" : codes.includes(country) ? "here" : "abroad";
  return { ...fit, worldwide: false, listed: [], country: { state: state === "here" ? "open" : state === "abroad" ? "closed" : "unknown" }, office: { state, codes } };
}

/** A blocker the CV Review treats as a hard filter: the role is not open to the person whatever the rest says. */
export const isBlocked = (f: CardFit) => f.country.state === "closed" || f.language.state === "missing" || f.field.state === "other";
export const BLOCKED_MAX = 35;
/** The CV describes another kind of work: never more than an average fit. */
export const DIFFERENT_MAX = 50;

/**
 * Match % for one role: country 25 · language 15 · profession 15 · kind of work 20 · the posting's repeated words the CV uses 25.
 * "Not stated" parts score half-ish (no claim either way). A hard blocker caps the result at 35, another kind of work at 50, so a
 * closed or unrelated role never reads as a good fit.
 */
export function matchPercent(f: CardFit): number {
  const country = f.country.state === "open" ? 25 : f.country.state === "unknown" ? 15 : 0;
  const language = f.language.state === "none" || f.language.state === "ok" ? 15 : f.language.state === "check" ? 8 : 0;
  const field = f.field.state === "other" ? 0 : 15;
  const role = f.role.state === "close" ? 20 : f.role.state === "unclear" ? 8 : 0;
  const t = f.terms;
  const total = t ? t.present.length + t.missing.length : 0;
  const words = !t || total === 0 ? 12 : Math.round((25 * t.present.length) / total);
  let sum = Math.max(0, Math.min(100, country + language + field + role + words));
  if (f.role.state === "different") sum = Math.min(sum, DIFFERENT_MAX);
  return isBlocked(f) ? Math.min(sum, BLOCKED_MAX) : sum;
}

export type Reason =
  | { k: "worldwide" }
  | { k: "country"; c: string }
  | { k: "office_here"; codes: string[] }
  | { k: "field" }
  | { k: "role" }
  | { k: "language"; codes: string[] }
  | { k: "words"; words: string[] };

export type Gap =
  | { k: "country_closed"; c: string }
  | { k: "office_abroad"; codes: string[] }
  | { k: "language_missing"; codes: string[] }
  | { k: "field_other" }
  | { k: "role_different" }
  | { k: "words_missing"; words: string[] }
  | { k: "language_check"; codes: string[] }
  | { k: "country_list"; codes: string[] }
  | { k: "country_unknown" };

export const REASONS_MAX = 3;
const WORDS_SHOWN = 5;
const LISTED_SHOWN = 6;
/** The missing-words line needs at least this many meaningful words, else it says nothing useful. */
export const MISSING_MIN = 2;

/**
 * Words a posting repeats that say nothing about the role (UX QA 2026-12-05). Display only: the % still counts every word, so
 * the weights are unchanged.
 */
export const SHOWN_STOP_WORDS = new Set([
  "through", "problems", "problem", "solving", "solve", "process", "processes", "companies", "company", "open", "keeps", "keep", "care",
  "work", "working", "works", "team", "teams", "role", "roles", "job", "jobs", "people", "help", "helps", "make", "makes", "making", "well",
  "within", "across", "including", "based", "using", "ability", "able", "strong", "great", "good", "best", "new", "high", "like", "also",
  "join", "joining", "looking", "want", "need", "needs", "years", "year", "time", "day", "days", "way", "ways", "things", "thing", "part",
  "world", "every", "each", "other", "others", "more", "most", "many", "much", "very", "really", "about", "into", "over", "under", "while",
  "where", "when", "what", "which", "who", "whom", "whose", "will", "would", "could", "should", "must", "can", "may", "our", "your", "their",
  "they", "them", "this", "that", "these", "those", "with", "from", "have", "has", "had", "been", "being", "are", "were", "was", "is",
  "experience", "opportunity", "opportunities", "environment", "culture", "mission", "impact", "passion", "passionate", "excited",
  "love", "fast", "paced", "dynamic", "ideal", "candidate", "candidates", "apply", "application", "benefits", "offer", "offers", "plus",
  // Seniority words: they say how senior the role is, not what it is about.
  "staff", "senior", "junior", "lead", "principal", "head", "intern", "interns", "internship", "entry", "mid",
]);
const meaningful = (words: string[]) => words.filter((w) => w.length > 2 && !SHOWN_STOP_WORDS.has(w.toLowerCase()));

/** A looser root than the ranking's stem, so "engineering"/"Engineer" and "designer"/"designed" meet. Display only. */
export function wordRoot(word: string): string {
  let w = word.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (let i = 0; i < 2; i++) {
    const next = w.replace(/(ings|ing|ions|ion|ments|ment|ers|er|ed|es|s)$/, "");
    if (next.length < 4 || next === w) break;
    w = next;
  }
  return w;
}

/** Each root of the CV with the first form the CV writes it in. */
export function cvForms(cvText: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const raw of cvText.normalize("NFC").match(/\p{L}{3,}/gu) ?? []) {
    const root = wordRoot(raw);
    if (!out.has(root)) out.set(root, raw.toLowerCase());
  }
  return out;
}

/**
 * The posting's repeated words as the card shows them: a word whose root is in the CV is shown as the CV writes it (never as a
 * missing word); the rest stay missing. Display only: the % keeps counting the ranking's own split.
 */
export function shownTerms(terms: { present: string[]; missing: string[] } | null, cvText: string): { present: string[]; missing: string[] } {
  if (!terms) return { present: [], missing: [] };
  const forms = cvForms(cvText);
  const present: string[] = [];
  const missing: string[] = [];
  for (const w of meaningful([...terms.present, ...terms.missing])) {
    const form = forms.get(wordRoot(w));
    if (form) {
      if (!present.includes(form) && !SHOWN_STOP_WORDS.has(form)) present.push(form);
    } else if (!terms.present.includes(w) && !missing.includes(w)) missing.push(w);
  }
  return { present, missing };
}

/**
 * Up to 3 reasons it fits and up to 3 things missing, only from what the check found (never filled up to three). Like the CV
 * Review, it states what the posting lists and which of its words the CV uses; it never says a skill is or is not there.
 */
export function explain(f: CardFit, country: string, cvText = ""): { reasons: Reason[]; gaps: Gap[] } {
  const reasons: Reason[] = [];
  const gaps: Gap[] = [];
  if (f.office) {
    if (f.office.state === "here") reasons.push({ k: "office_here", codes: f.office.codes });
    else if (f.office.state === "abroad") gaps.push({ k: "office_abroad", codes: f.office.codes });
  } else if (f.country.state === "open") reasons.push(f.worldwide || !isCountry(country) ? { k: "worldwide" } : { k: "country", c: country });
  else if (f.country.state === "closed") gaps.push({ k: "country_closed", c: country });

  if (f.language.state === "missing") gaps.push({ k: "language_missing", codes: f.language.codes });
  if (f.field.state === "other") gaps.push({ k: "field_other" });
  // A contradicting pair shows only its stronger line (display only): "in your field" vs "a different kind of work" keeps the
  // more specific kind-of-work gap; "similar work" vs "a profession your CV is not in" keeps the profession gap.
  if (f.field.state === "ok" && f.role.state !== "different") reasons.push({ k: "field" });
  if (f.role.state === "close" && f.field.state !== "other") reasons.push({ k: "role" });
  // "Another profession" already says it: "another kind of work" next to it is the same point twice.
  if (f.role.state === "different" && f.field.state !== "other") gaps.push({ k: "role_different" });
  if (f.language.state === "ok") reasons.push({ k: "language", codes: f.language.codes });
  const { present, missing } = cvText ? shownTerms(f.terms, cvText) : { present: meaningful(f.terms?.present ?? []), missing: meaningful(f.terms?.missing ?? []) };
  if (present.length) reasons.push({ k: "words", words: present.slice(0, WORDS_SHOWN) });
  if (missing.length >= MISSING_MIN) gaps.push({ k: "words_missing", words: missing.slice(0, WORDS_SHOWN) });
  if (f.language.state === "check") gaps.push({ k: "language_check", codes: f.language.codes });
  // The visitor gave no country: say which countries the role is limited to, never that the posting does not say.
  if (!f.office && f.country.state === "unknown") gaps.push(f.listed.length ? { k: "country_list", codes: f.listed.slice(0, LISTED_SHOWN) } : { k: "country_unknown" });
  return { reasons: reasons.slice(0, REASONS_MAX), gaps: gaps.slice(0, REASONS_MAX) };
}

/** "X more jobs": shown exactly up to the cap, then "50+". */
export const MORE_CAP = 50;
export type More = { n: number; capped: boolean } | null;

export function capMore(n: number | null | undefined, cap = MORE_CAP): More {
  if (n === null || n === undefined || !Number.isFinite(n) || n < 0) return null;
  return n > cap ? { n: cap, capped: true } : { n: Math.floor(n), capped: false };
}

/** Which Pro line to show: with the number, with "50+", without a number (count unavailable), or none known to match. */
export function moreKind(more: More): "count" | "capped" | "unknown" | "none" {
  if (!more) return "unknown";
  if (more.n === 0) return "none";
  return more.capped ? "capped" : "count";
}

export type PoolJob = MatchJob & { key: string };

/**
 * Open roles that match the CV with the same rules SOJI Pro uses for its list (lib/cv/match.ts scoreJob), leaving out this role.
 * Stops counting at cap + 1: the answer is "cap+" from there, so the work is bounded whatever the pool size.
 */
export function countMore(pool: PoolJob[], prefs: CvPrefs, targetField: string, cvText: string, selfKey: string, cap = MORE_CAP): number {
  const terms = profileTerms(cvText);
  let n = 0;
  for (const job of pool) {
    if (job.key === selfKey) continue;
    if (scoreJob(job, prefs, targetField, terms)) n++;
    if (n > cap) break;
  }
  return n;
}
