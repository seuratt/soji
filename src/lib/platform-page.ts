import { cache } from "react";
import { getSlimActiveJobs } from "./jobs";
import { getPublishedArticles } from "./articles";
import { MIN_N, computePayIndex, platformOf, usd, type PayStat } from "./pay-index";
import { platformFacts } from "./platform-facts";
import { PLATFORMS, REVIEW_SLUG, platformForSlug, type Platform } from "./platforms";
import { processFor, processRows, sourcedCount, type PlatformProcess, type ProcessT } from "./platform-process";

/**
 * Data pages per platform, /platforms/{id} (SEO-19): intent "{X} jobs / pay / interview". Everything comes from SOJI's own
 * listings (roles, Pay Index, platform-facts) and from the platform's own help pages (platform-process); nothing else.
 */

/** Official home pages, for Organization.url in the JSON-LD (the platform's own domain, nothing else). */
export const PLATFORM_SITE: Record<string, string> = {
  "handshake-ai": "https://joinhandshake.com",
  alignerr: "https://www.alignerr.com",
  dataannotation: "https://www.dataannotation.tech",
  outlier: "https://outlier.ai",
  mercor: "https://mercor.com",
  micro1: "https://www.micro1.ai",
  prolific: "https://www.prolific.com",
  remotasks: "https://www.remotasks.com",
  appen: "https://appen.com",
  toloka: "https://toloka.ai",
};

export const getPlatform = (id: string): Platform | null => PLATFORMS.find((p) => p.id === id) ?? null;

type FactJob = Parameters<typeof platformFacts>[0][number] & { company: string };

/** Open SOJI roles of a platform (Mercor and Micro1 are the only ones SOJI lists today; the others have none). */
export function platformJobs<J extends { company: string }>(jobs: J[], p: Platform): J[] {
  return p.company ? jobs.filter((j) => platformOf(j.company) === p.company) : [];
}

/**
 * A page is indexed when it has something of its own to show: open roles, or at least two sourced facts. A platform with only
 * a review article gets a noindex page (useful from the article), and one with nothing at all is a 404.
 */
export function platformPageState(roles: number, process: PlatformProcess, hasReview: boolean): "index" | "noindex" | "none" {
  if (roles > 0 || sourcedCount(process) >= 2) return "index";
  return hasReview || sourcedCount(process) > 0 ? "noindex" : "none";
}

/** The platform's review ("is X legit") article, written in the page language when there is one. */
export function reviewFor<A extends { slug: string; translations: { locale: string }[] }>(articles: A[], p: Platform, locale: string): A | null {
  const reviews = articles.filter((a) => REVIEW_SLUG.test(a.slug) && platformForSlug(a.slug)?.id === p.id);
  return reviews.find((a) => a.translations.some((tr) => tr.locale === locale)) ?? reviews[0] ?? null;
}

export type PlatformT = (key: string, values?: Record<string, string | number>) => string;

type AnswerInput = {
  name: string;
  date: string;
  roles: number;
  worldwide: number;
  stat: PayStat | null;
  process: PlatformProcess;
  /** Rendered process values (methods / cadence / interview) in the page language. */
  labels: { methods?: string; cadence?: string; interview?: string };
};

/** The answer paragraph at the top: today's roles and pay, then the sourced payment and screening facts. */
export function platformAnswer(a: AnswerInput, t: PlatformT): string {
  return [
    a.roles > 0 ? t("answerRoles", { date: a.date, count: a.roles, name: a.name, worldwide: a.worldwide }) : t("answerNoRoles", { date: a.date, name: a.name }),
    a.stat && a.stat.n >= MIN_N ? t("answerPay", { median: usd(a.stat.median), low: usd(a.stat.p25), high: usd(a.stat.p75), n: a.stat.n }) : "",
    a.labels.methods ? t("answerMethods", { name: a.name, methods: a.labels.methods }) : "",
    a.labels.cadence ? t("answerCadence", { cadence: a.labels.cadence }) : "",
    a.labels.interview ? t("answerInterview", { interview: a.labels.interview }) : "",
    t("answerClose"),
  ]
    .filter(Boolean)
    .join(" ");
}

/** FAQ from the same data; a question without a sourced answer is left out. */
export function platformFaq(a: AnswerInput, t: PlatformT): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  if (a.stat && a.stat.n >= MIN_N) {
    out.push({ q: t("qPay", { name: a.name }), a: t("aPay", { name: a.name, median: usd(a.stat.median), low: usd(a.stat.p25), high: usd(a.stat.p75), n: a.stat.n, date: a.date }) });
  }
  if (a.labels.methods) {
    out.push({ q: t("qMethods", { name: a.name }), a: [t("aMethods", { name: a.name, methods: a.labels.methods }), a.labels.cadence ? t("aCadence", { cadence: a.labels.cadence }) : ""].filter(Boolean).join(" ") });
  }
  if (a.process.interview) {
    const key = { "ai-interview": "aInterviewAi", assessment: "aInterviewAssessment", "project-evaluations": "aInterviewProject" }[a.process.interview.value];
    out.push({ q: t("qInterview", { name: a.name }), a: t(key, { name: a.name }) });
  }
  out.push({ q: t("qRoles", { name: a.name }), a: t("aRoles", { count: a.roles, date: a.date }) });
  return out;
}

/** Everything a platform page needs, from one read of the open jobs and articles (memoised per request). */
export const getPlatformPageData = cache(async (id: string, locale: string) => {
  const platform = getPlatform(id);
  if (!platform) return null;
  const [jobs, articles] = await Promise.all([getSlimActiveJobs(locale), getPublishedArticles(locale)]);
  const index = computePayIndex(jobs, locale);
  const mine = platformJobs(jobs, platform);
  const process = processFor(platform.id);
  const review = reviewFor(articles, platform, locale);
  const state = platformPageState(mine.length, process, !!review);
  if (state === "none") return null;
  const facts = platform.company ? platformFacts(jobs as FactJob[], platform.company, locale, 5) : { roles: 0, worldwide: 0, countries: [], lastChecked: null };
  const stat = platform.company ? (index.platforms.find((x) => x.name === platform.company)?.stat ?? null) : null;
  return { platform, jobs: mine, process, review, state, facts, stat, lastUpdated: index.lastUpdated };
});

/** Process values for the answer/FAQ, in the page language. */
export function processLabels(process: PlatformProcess, t: ProcessT, list: (items: string[]) => string) {
  const rows = processRows(process, t, (d) => d, list);
  return {
    methods: rows.find((r) => r.key === "payMethods")?.value,
    cadence: rows.find((r) => r.key === "cadence")?.value,
    interview: rows.find((r) => r.key === "interview")?.value,
  };
}

export const META_MIN = 140;
export const META_MAX = 160;

/**
 * Meta description built only from what the page shows (QA final F-4): today's roles, then listed pay when the Pay Index has
 * enough roles, then the sourced payment / screening facts, then true general sentences (free to apply, checked daily). Of
 * all orderly selections that start with the roles sentence, the one that keeps the most important parts within 140–160
 * characters wins; if none reaches 140, the longest one up to 160.
 */
export function platformMeta(a: AnswerInput, t: PlatformT): string {
  const lead = t("metaLead", { name: a.name, count: a.roles });
  const optional = [
    a.stat && a.stat.n >= MIN_N ? t("metaPay", { median: usd(a.stat.median), n: a.stat.n }) : "",
    a.labels.methods ? t("metaMethods", { name: a.name, methods: a.labels.methods }) : "",
    a.labels.interview ? t("metaInterview", { interview: a.labels.interview }) : "",
    a.labels.cadence ? t("metaCadence", { cadence: a.labels.cadence }) : "",
    a.labels.methods || a.labels.interview || a.labels.cadence ? t("metaSources", { name: a.name }) : "",
    t("metaFree"),
    t("metaDaily"),
  ].filter(Boolean);
  let best: { text: string; score: number; inRange: boolean } | null = null;
  for (let mask = 0; mask < 1 << optional.length; mask++) {
    const picked = optional.filter((_, i) => mask & (1 << i));
    const text = [lead, ...picked].join(" ");
    if (text.length > META_MAX) continue;
    // Earlier parts weigh more: bit i of the mask counts 2^(n-1-i).
    const score = optional.reduce((acc, _, i) => acc + (mask & (1 << i) ? 2 ** (optional.length - 1 - i) : 0), 0);
    const inRange = text.length >= META_MIN;
    if (!best || (inRange && !best.inRange) || (inRange === best.inRange && (inRange ? score > best.score : text.length > best.text.length))) best = { text, score, inRange };
  }
  return best?.text ?? lead;
}
