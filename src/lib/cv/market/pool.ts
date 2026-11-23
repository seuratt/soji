import { WORLDWIDE, type RoleType } from "../constants";
import type { CvPrefs } from "../prefs";
import { coreHits, coreTerms, differentWork, profileTerms, relevancePoints, subjectMismatch } from "../relevance";
import { isOpenTo } from "./eligibility";
import { DEFAULT_FETCHERS } from "./sources";
import type { Fetcher, MarketJob, VerifiedJob, VerifyResult, Workplace } from "./types";
import { verifyJob, type VerifyOptions } from "./verify";

/** Title words per role the person can pick (mirrors the categories of ROLE_CATEGORIES in match.ts, as words). */
const ROLE_TITLE: Record<RoleType, RegExp> = {
  annotation: /annotat|labell?ing|data collection|transcri/i,
  rlhf: /rlhf|ai (?:trainer|tutor|evaluator|data|content)|prompt|red.?team|\bllm\b|model (?:evaluat|train)|reinforcement|alignment|ai safety/i,
  domain_expert: /domain expert|subject matter|\bsme\b|expert (?:reviewer|contributor)/i,
  language: /translat|locali[sz]|linguist|interpret|language (?:specialist|expert|lead)/i,
  writing_review: /edit(?:or|ing)|proofread|copy ?edit|content (?:review|moderat)/i,
  data_qa: /\bqa\b|quality (?:assurance|analyst)|data (?:quality|analyst)|evaluator/i,
  support: /support|customer (?:success|service|experience)|help ?desk|service desk|community (?:manager|support)/i,
  writing: /writer|writing|copywrit|content (?:writer|creator|strategist|marketing)|editor|technical writ|journalist/i,
  software_it: /engineer|developer|software|devops|\bsre\b|programmer|backend|front.?end|full.?stack|data scientist|machine learning|security|sysadmin/i,
  design: /design|\bux\b|\bui\b|brand (?:design|identity)|creative (?:director|designer|lead|producer)|illustrat|visual|motion|art director|graphic/i,
  admin_va: /assistant|administrat|coordinator|office manager/i,
  sales_marketing: /sales|marketing|growth|account (?:executive|manager)|business development|\bsdr\b|\bbdr\b|\bseo\b|demand gen|partnership|lifecycle|\bcrm\b/i,
  operations: /operations|\bops\b|program manager|project manager|recruit|talent|\bhr\b|people partner|finance|business analyst|chief of staff|procurement/i,
};

/** Same idea for the CV's field, so a person with no matching role pick still sees roles in their own field. */
const FIELD_TITLE: Record<string, RegExp> = {
  healthcare: /clinical|medical|health|nurs|physician|pharma/i,
  legal: /legal|counsel|paralegal|compliance|attorney/i,
  finance_accounting: /financ|accountant|accounting|audit|\btax\b|bookkeep|controller/i,
  software_engineering: ROLE_TITLE.software_it,
  data_science_ml: /data|machine learning|\bml\b|\bai\b|scientist|analytics/i,
  stem_science: /scien|research|biolog|chemi|physic|math|\blab\b/i,
  languages_translation: ROLE_TITLE.language,
  writing_editing: ROLE_TITLE.writing,
  education: /teach|tutor|educat|curriculum|instruct|learning/i,
  customer_support: ROLE_TITLE.support,
  creative_media: /design|video|creative|editor|media|content|audio|animat|photo/i,
};

const SEARCH_TERM: Record<RoleType, string> = {
  annotation: "data annotation", rlhf: "ai trainer", domain_expert: "domain expert", language: "translator", writing_review: "editor",
  data_qa: "data quality", support: "customer support", writing: "writer", software_it: "software engineer", design: "designer",
  admin_va: "virtual assistant", sales_marketing: "marketing", operations: "operations",
};

const LANGUAGE_WORD: Record<string, string> = { pt: "portuguese", es: "spanish", fr: "french", de: "german", it: "italian", hi: "hindi" };
/** Languages the wizard has no code for: they only count for people who picked "other". */
const OTHER_LANGUAGE_WORDS = "amharic arabic bengali bulgarian chinese mandarin cantonese czech danish dutch farsi persian filipino tagalog finnish greek hebrew hungarian indonesian japanese korean malay norwegian polish romanian russian serbian swahili swedish tamil thai turkish ukrainian urdu vietnamese yoruba zulu".split(" ");
const DAY_MS = 86_400_000;

export type ScoredJob = { job: MarketJob; score: number };

export type SourceReport = {
  source: string;
  name: string;
  fetched: number;
  /** Open to the person's countries (or worldwide). */
  eligible: number;
  /** Still there after every filter and dedupe. */
  kept: number;
  error?: string;
  ms: number;
};

export type PoolInput = {
  prefs: CvPrefs;
  targetField: string;
  profileText: string;
  limit?: number;
  fetchers?: Fetcher[];
  /** Kinds of workplace to look for. Absent: remote only, as before. */
  types?: Workplace[];
  /** Most candidates from one company, so one employer does not fill the list. Default 3. */
  perCompany?: number;
  now?: Date;
};

export type PoolResult = { candidates: ScoredJob[]; perSource: SourceReport[] };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const urlKey = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.host}${x.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return u;
  }
};

/** The words a source can search for, from the roles the person picked. */
export function searchKeywords(prefs: CvPrefs): string[] {
  return [...new Set(prefs.roleTypes.map((r) => SEARCH_TERM[r]))].slice(0, 3);
}

/** 25 when the title names a chosen role, 18 for the CV's field, 12 when the source's own category/tags do; 0 = not for this person. */
export function roleFit(job: MarketJob, prefs: CvPrefs, targetField: string): number {
  if (prefs.roleTypes.some((r) => ROLE_TITLE[r].test(job.title))) return 25;
  const field = FIELD_TITLE[targetField];
  if (field?.test(job.title)) return 18;
  const head = job.tags.slice(0, 3).join(" ");
  if (head && prefs.roleTypes.some((r) => ROLE_TITLE[r].test(head))) return 12;
  return 0;
}

/** True when the post asks for a language the person did not list: named in the title, or asked as fluent/native/speaking in the start of the text. */
function needsOtherLanguage(job: MarketJob, prefs: CvPrefs): boolean {
  const title = job.title.toLowerCase();
  const text = `${title} ${job.description.slice(0, 600).toLowerCase()}`;
  const asked = (word: string) =>
    new RegExp(`\\b${word}\\b`).test(title) || new RegExp(`(?:fluent|native|proficien\\w*|bilingual)\\W+(?:in\\W+)?${word}|${word}[-\\s](?:speaking|native|fluent)`).test(text);
  const known = Object.entries(LANGUAGE_WORD).some(([code, word]) => !(prefs.languages as string[]).includes(code) && asked(word));
  return known || (!(prefs.languages as string[]).includes("other") && OTHER_LANGUAGE_WORDS.some(asked));
}

function recency(job: MarketJob, now: Date): number {
  if (!job.postedAt) return 0;
  const age = (now.getTime() - new Date(job.postedAt).getTime()) / DAY_MS;
  return age <= 7 ? 5 : age <= 30 ? 2 : age > 60 ? -5 : 0;
}

/**
 * A remote job is open to the countries it lists. A hybrid or on-site job is open to the country of its office, and only when that country is one the
 * person chose by name: "anywhere" says nothing about where an office is.
 */
export function fitsPlace(job: MarketJob, types: Workplace[], chosen: string[], anywhere: boolean): boolean {
  const kind: Workplace = job.workplace ?? (job.remote ? "remote" : "onsite");
  if (!types.includes(kind)) return false;
  if (kind === "remote") return isOpenTo(job, chosen, anywhere);
  return Array.isArray(job.countries) && chosen.some((c) => (job.countries as string[]).includes(c));
}

export function scoreCandidate(job: MarketJob, input: PoolInput, terms: Set<string>, now: Date, core: Set<string> = new Set()): ScoredJob | null {
  const { prefs, targetField } = input;
  const anywhere = prefs.countries.includes(WORLDWIDE);
  const chosen = prefs.countries.filter((c) => c !== WORLDWIDE);
  if (!fitsPlace(job, input.types ?? ["remote"], chosen, anywhere)) return null;
  if (terms.size > 0 && subjectMismatch(terms, job.title)) return null;
  // A different kind of work (graphic and motion for a product designer) is not a match, whatever the broad role says.
  if (differentWork(core, job.title)) return null;
  // The wizard roles are broad; the person's own job titles are the sharper signal (a "Product Manager" in a designer's CV).
  const fit = roleFit(job, prefs, targetField) || (coreHits(core, job.title) > 0 ? 15 : 0);
  if (fit === 0 || needsOtherLanguage(job, prefs)) return null;
  const explicit = job.countries !== "worldwide" && chosen.some((c) => job.countries.includes(c)) ? 3 : 0;
  const score = fit + relevancePoints(terms, job.title, job.description) + Math.min(16, coreHits(core, job.title) * 8) + recency(job, now) + explicit;
  return { job, score };
}

type Fetched = { fetcher: Fetcher; jobs: MarketJob[]; error?: string; ms: number };

async function runFetcher(f: Fetcher, keywords: string[], types?: Workplace[]): Promise<Fetched> {
  const t0 = Date.now();
  try {
    return { fetcher: f, jobs: await f.fetch({ keywords, ...(types ? { types } : {}) }), ms: Date.now() - t0 };
  } catch (e) {
    return { fetcher: f, jobs: [], error: e instanceof Error ? e.message : String(e), ms: Date.now() - t0 };
  }
}

/** Fetch every source in parallel, keep what is open to the person's countries and fits them, dedupe, return the best `limit`. */
export async function buildMarketPool(input: PoolInput): Promise<PoolResult> {
  const now = input.now ?? new Date();
  const terms = profileTerms(input.profileText);
  const core = coreTerms(input.profileText);
  const fetched = await Promise.all((input.fetchers ?? DEFAULT_FETCHERS).map((f) => runFetcher(f, searchKeywords(input.prefs), input.types)));

  const chosen = input.prefs.countries.filter((c) => c !== WORLDWIDE);
  const anywhere = input.prefs.countries.includes(WORLDWIDE);
  const reports = new Map<string, SourceReport>();
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const scored: ScoredJob[] = [];

  for (const f of fetched) {
    const report: SourceReport = { source: f.fetcher.source.id, name: f.fetcher.source.name, fetched: f.jobs.length, eligible: 0, kept: 0, ms: f.ms, ...(f.error ? { error: f.error } : {}) };
    reports.set(report.source, report);
    for (const job of f.jobs) {
      if (fitsPlace(job, input.types ?? ["remote"], chosen, anywhere)) report.eligible++;
      const s = scoreCandidate(job, input, terms, now, core);
      if (!s) continue;
      const keys = { url: urlKey(job.url), title: `${norm(job.company)}|${norm(job.title)}` };
      if (seenIds.has(job.id) || seenUrls.has(keys.url) || seenTitles.has(keys.title)) continue;
      seenIds.add(job.id);
      seenUrls.add(keys.url);
      seenTitles.add(keys.title);
      scored.push(s);
      report.kept++;
    }
  }

  // Stable sort: equal scores keep source order (employer boards first).
  const sorted = scored.map((j, i) => ({ j, i })).sort((a, b) => b.j.score - a.j.score || a.i - b.i).map((x) => x.j);
  const perCompany = input.perCompany ?? 3;
  const counts = new Map<string, number>();
  const candidates: ScoredJob[] = [];
  for (const j of sorted) {
    const k = norm(j.job.company);
    if ((counts.get(k) ?? 0) >= perCompany) continue;
    counts.set(k, (counts.get(k) ?? 0) + 1);
    candidates.push(j);
    if (candidates.length >= (input.limit ?? 60)) break;
  }
  return { candidates, perSource: [...reports.values()] };
}

export type VerifyTopOptions = VerifyOptions & {
  max?: number;
  concurrency?: number;
  /** Replaceable for tests. */
  verify?: (job: MarketJob, opts: VerifyOptions) => Promise<VerifyResult>;
};

export type VerifyTopResult = {
  verified: VerifiedJob[];
  checked: number;
  /** Count of failed checks by reason. */
  failed: Record<string, number>;
};

/** Verifies candidates in score order, `concurrency` at a time, and stops once `max` passed. Only jobs that passed are returned. */
export async function verifyTopDetailed(candidates: ScoredJob[], opts: VerifyTopOptions = {}): Promise<VerifyTopResult> {
  const max = opts.max ?? 15;
  const check = opts.verify ?? verifyJob;
  const results: (VerifyResult | undefined)[] = new Array(candidates.length).fill(undefined);
  let next = 0;
  let passed = 0;

  async function worker() {
    while (passed < max && next < candidates.length) {
      const i = next++;
      const res = await check(candidates[i].job, { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs });
      results[i] = res;
      if (res.ok) passed++;
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 4) }, worker));

  const verified: VerifiedJob[] = [];
  const failed: Record<string, number> = {};
  let checked = 0;
  results.forEach((res, i) => {
    if (!res) return;
    checked++;
    if (res.ok) {
      if (verified.length < max) verified.push({ ...candidates[i], check: res, verifiedAt: res.checkedAt });
    } else failed[res.reason] = (failed[res.reason] ?? 0) + 1;
  });
  return { verified, checked, failed };
}

/** The jobs that passed, in score order (max 15 by default). */
export async function verifyTop(candidates: ScoredJob[], opts: VerifyTopOptions = {}): Promise<VerifiedJob[]> {
  return (await verifyTopDetailed(candidates, opts)).verified;
}
