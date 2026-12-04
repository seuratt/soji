import { detectLanguage } from "@/lib/cv/lang";
import { getJobBySlug } from "@/lib/jobs";
import { entrySlug } from "./preparation";
import { getTechJob, countryList } from "@/lib/tech-jobs/queries";
import { parseTechRowSlug, techLocation } from "./tech-feed";
import { getWorldRole, parseWorldRowSlug, worldPlace } from "./world-feed";
import { readFacts, type JobFacts } from "@/lib/jobs/facts";
import { extractApplyEmail } from "./apply-flow";
import { prisma } from "@/lib/prisma";
import { wdb, worldEnabled } from "@/lib/world/db";

/** What the App's job panel shows (audit 2026-11-25, step 2). Plain data, no AI; the eligibility comes from the list row. */
export type JobDetail = {
  slug: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salary: { min: number | null; max: number | null; currency: string };
  /** Free-text pay from an employer posting (Tech & Startups), when it gives one. */
  salaryText: string | null;
  /** Markdown from the listing, in the person's language when we have it. */
  description: string;
  verifiedAt: string | null;
  /** Hours per week from the job's key facts ("10-20" or "15"), when the team filled them (APP-517 header chip). */
  hoursPerWeek: string | null;
  /** Publication date (ISO), for the panel opened from a link to a role that is not in the list (APP-517 QA I5). */
  createdAt: string;
  /** Counts the click and sends the person to the listing (same route as the public job page). */
  applyHref: string;
  /** APP-552: the listing has a link to apply on (the employer's posting or SOJI's form). False = the flow explains it. */
  hasApplyLink?: boolean;
  /** APP-552: the address the ad asks applications to be sent to (`extractApplyEmail`, conservative), or null. */
  applyEmail?: string | null;
  /** APP-547 structured facts (kinds of work, salary…), for the panel's wizard notes (APP-546 C). */
  source?: "soji" | "tech" | "world";
  facts?: JobFacts;
  /** APP-549: Worldwide roles are hybrid or on-site (the panel says so next to the place). */
  workMode?: "hybrid" | "onsite";
  /** APP-557 (A7): the language the ad is written in (en | pt | es | fr | de | it), guessed from its original text. */
  adLanguage?: string | null;
};

const AD_LANGS = ["en", "pt", "es", "fr", "de", "it"];
/** The original ad's language (stopword guess), only among the CV languages; null when unsure (short text). */
export function adLanguageOf(text: string | null | undefined): string | null {
  const t = (text ?? "").trim();
  if (t.length < 80) return null;
  const g = detectLanguage(t);
  return AD_LANGS.includes(g) ? g : null;
}

/**
 * One open role for the panel. Closed roles and unknown slugs return null. Roles still in SOJI Pro early access are only
 * returned when `early` (paid plans), exactly as in the list.
 */
/** `job.meta.hoursPerWeek` as the public job page reads it: "15" or "10-20", anything else ignored. */
export function hoursFact(meta: unknown): string | null {
  const h = (meta && typeof meta === "object" ? (meta as { hoursPerWeek?: unknown }).hoursPerWeek : null) ?? null;
  return typeof h === "string" && /^\d{1,3}(-\d{1,3})?$/.test(h) ? h : null;
}

/** An apply link the browser can open (http/https); a mailto: link is the e-mail case, not a link. */
const hasLink = (u: string | null | undefined) => !!u && /^https?:\/\//i.test(u.trim());

/** Employer postings are stored as plain text with "• " list items; the panel reads Markdown. */
export const techTextToMarkdown = (text: string) => text.replace(/^• /gm, "- ");

export async function loadJobDetail(slug: string, locale: string, opts: { early: boolean }): Promise<JobDetail | null> {
  // APP-549 · Worldwide hybrid / on-site role ("world:<slug>"), read from the world database.
  const world = parseWorldRowSlug(slug);
  if (world) {
    const w = await getWorldRole(world);
    if (!w || w.closedAt || w.techSlug) return null;
    return {
      slug,
      title: w.title,
      company: w.company,
      location: worldPlace(w.location, w.country),
      // 04/12 · Remotas lists the remote roles read from career sites too (techSlug null).
      remote: w.workMode === "remote",
      salary: { min: null, max: null, currency: "USD" },
      salaryText: w.salary,
      description: techTextToMarkdown(w.description),
      adLanguage: adLanguageOf(w.description),
      verifiedAt: w.lastSeenAt.toISOString(),
      hoursPerWeek: null,
      createdAt: (w.postedAt ?? w.firstSeenAt).toISOString(),
      applyHref: `/go/world/${w.id}?l=${locale}`,
      hasApplyLink: hasLink(w.applyUrl || w.url),
      applyEmail: extractApplyEmail(w.description, w.applyUrl || w.url),
      source: "world",
      facts: readFacts((w as { facts?: unknown }).facts),
      workMode: w.workMode === "remote" ? undefined : w.workMode === "hybrid" ? "hybrid" : "onsite",
    };
  }
  const tech = parseTechRowSlug(slug);
  if (tech) {
    const t = await getTechJob(tech);
    if (!t || t.closedAt) return null;
    return {
      slug,
      title: t.title,
      company: t.company,
      location: techLocation(countryList(t.countries)) || t.location,
      remote: true,
      salary: { min: null, max: null, currency: "USD" },
      salaryText: t.salary,
      description: techTextToMarkdown(t.description),
      adLanguage: adLanguageOf(t.description),
      verifiedAt: t.lastSeenAt.toISOString(),
      hoursPerWeek: null,
      createdAt: (t.postedAt ?? t.firstSeenAt).toISOString(),
      applyHref: `/go/tech/${t.id}?l=${locale}`,
      hasApplyLink: hasLink(t.applyUrl || t.url),
      applyEmail: extractApplyEmail(t.description, t.applyUrl || t.url),
      source: "tech",
      facts: readFacts((t as { facts?: unknown }).facts),
    };
  }
  const clean = entrySlug(slug);
  if (!clean) return null;
  const job = await getJobBySlug(clean, locale);
  if (!job || !job.active || (job.earlyUntil && !opts.early)) return null;
  const prefix = locale === "en" ? "" : `/${locale}`;
  return {
    slug: job.slug,
    title: job.translation?.title ?? job.slug,
    company: job.company,
    location: job.location,
    remote: job.remote,
    salary: { min: job.salaryMin, max: job.salaryMax, currency: job.salaryCurrency },
    salaryText: null,
    description: job.translation?.description ?? "",
    // SOJI roles are written in English and translated: the original is the English text.
    adLanguage: adLanguageOf(job.translations.find((t) => t.locale === "en")?.description ?? job.translation?.description),
    verifiedAt: job.verifiedAt?.toISOString() ?? null,
    hoursPerWeek: hoursFact(job.meta),
    createdAt: job.createdAt.toISOString(),
    applyHref: `${prefix}/jobs/${job.slug}/apply`,
    // SOJI roles always have the site's apply page (it leads to the platform's referral link).
    hasApplyLink: true,
    applyEmail: extractApplyEmail(job.translations.find((t) => t.locale === "en")?.description ?? job.translation?.description ?? "", (job as { referralUrl?: string | null }).referralUrl ?? null),
    source: "soji",
    facts: readFacts((job as { facts?: unknown }).facts),
  };
}

/** A role that exists but is no longer open (APP-517 QA I5): what the panel says about it. */
export type ClosedJob = { slug: string; title: string; company: string; closedAt: string | null };

/**
 * The job panel's view of a slug: open (`detail`), closed but known (`closed`), or unknown (`missing`). Early-access roles
 * read as missing for the free plan, exactly as in the list.
 */
export async function loadJobPanel(slug: string, locale: string, opts: { early: boolean }): Promise<{ detail: JobDetail } | { closed: ClosedJob } | { missing: true }> {
  const detail = await loadJobDetail(slug, locale, opts);
  if (detail) return { detail };
  const world = parseWorldRowSlug(slug);
  if (world) {
    const w = await getWorldRole(world);
    return w?.closedAt ? { closed: { slug, title: w.title, company: w.company, closedAt: w.closedAt.toISOString() } } : { missing: true };
  }
  const tech = parseTechRowSlug(slug);
  if (tech) {
    const t = await getTechJob(tech);
    return t?.closedAt ? { closed: { slug, title: t.title, company: t.company, closedAt: t.closedAt.toISOString() } } : { missing: true };
  }
  const clean = entrySlug(slug);
  const job = clean ? await getJobBySlug(clean, locale) : null;
  if (!job || job.active || (job.earlyUntil && !opts.early)) return { missing: true };
  return { closed: { slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, closedAt: (job.expiresAt ?? job.updatedAt ?? null)?.toISOString() ?? null } };
}

/**
 * APP-552 QA M15 · which of these role refs are still open, with light selects (no description, no translations). For Hoje's
 * "Ainda te queres candidatar a …?" reminders. Early-access SOJI roles count as open for paid plans only, like the list.
 */
export async function openJobRefs(refs: string[], opts: { early: boolean }): Promise<Set<string>> {
  const out = new Set<string>();
  const soji: string[] = [];
  const tech = new Map<string, string>();
  const world = new Map<string, string>();
  for (const r of refs) {
    const w = parseWorldRowSlug(r);
    const t = w ? null : parseTechRowSlug(r);
    if (w) world.set(w, r);
    else if (t) tech.set(t, r);
    else {
      const s = entrySlug(r);
      if (s) soji.push(s);
    }
  }
  const now = new Date();
  const [sojiRows, techRows, worldRows] = await Promise.all([
    soji.length ? prisma.job.findMany({ where: { slug: { in: soji }, active: true }, select: { slug: true, publicAt: true } }) : Promise.resolve([]),
    tech.size ? prisma.techJob.findMany({ where: { slug: { in: [...tech.keys()] }, closedAt: null }, select: { slug: true } }) : Promise.resolve([]),
    world.size && worldEnabled() ? wdb().worldJob.findMany({ where: { slug: { in: [...world.keys()] }, closedAt: null, techSlug: null }, select: { slug: true } }).catch(() => []) : Promise.resolve([]),
  ]);
  for (const j of sojiRows) if (opts.early || !j.publicAt || j.publicAt <= now) out.add(j.slug);
  for (const t of techRows) out.add(tech.get(t.slug)!);
  for (const w of worldRows) out.add(world.get(w.slug)!);
  return out;
}
