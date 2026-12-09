import { getActiveJobs } from "@/lib/jobs";
import { isCountry } from "@/lib/cv/countries";
import type { RoleType } from "@/lib/cv/constants";
import { matchJobs } from "@/lib/cv/match";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { loadTechRows } from "@/lib/app/tech-feed";
import { loadWorldCandidates, type WorldMode } from "@/lib/app/world-feed";
import { dedupeWorld, engineCompat, pointsScore, worldExplain, worldTerms, type WorldTerms } from "@/lib/app/world-score";
import { canApply, explicitAdEligibility, readAdRequirements } from "@/lib/app/eligibility";
import { fitBand, type FitBand } from "@/lib/app/fit-band";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { regionsOf } from "@/lib/tech-jobs/classify";
import { worldEnabled } from "@/lib/world/db";

/**
 * Onda 2 · The /pro demo without an account (Pedro 2026-12-09: area, country, work mode). Three answers stand in for a
 * profile with that profession, the area's kinds of work and that country, and the roles are scored by the App's own rules,
 * with no CV (so no skills) and no AI call:
 *   remote          → AI jobs + Tech & Startups through the shared engine (cv/match.ts) and the App's % (engineCompat);
 *   hybrid / onsite → Worldwide roles with an office in that country, read by the App's candidate query (title words, one
 *                     LIMITed read on the world database's scope index) and scored by world-score, like the App's list.
 * Nothing is stored. The visitor sees DEMO_SHOWN roles; the other fits are only counted (their titles never leave the server).
 */
export const DEMO_SHOWN = 3;
/** Most locked rows drawn behind the blur (their scores only). */
export const DEMO_LOCKED_ROWS = 4;
/** Worldwide candidates read per answer set (the App reads 1 500 for a person; the demo keeps the read small). */
export const DEMO_WORLD_POOL = 400;
const TECH_POOL = 1500;

export const DEMO_MODES = ["remote", "hybrid", "onsite"] as const;
export type DemoMode = (typeof DEMO_MODES)[number];

/** The areas offered in the demo: the kinds of work they open and the English profession the titles are read against. */
export const DEMO_AREAS = {
  ai: { roles: ["rlhf", "annotation", "data_qa"], profession: "AI Trainer" },
  software: { roles: ["software_it"], profession: "Software Engineer" },
  data: { roles: ["software_it"], profession: "Data Analyst" },
  design: { roles: ["design"], profession: "Product Designer" },
  writing: { roles: ["writing", "language"], profession: "Content Writer" },
  support: { roles: ["support", "admin_va"], profession: "Customer Support Specialist" },
  marketing: { roles: ["sales_marketing"], profession: "Marketing Manager" },
  operations: { roles: ["operations"], profession: "Operations Manager" },
} as const satisfies Record<string, { roles: RoleType[]; profession: string }>;
export type DemoArea = keyof typeof DEMO_AREAS;
export const isDemoArea = (v: string): v is DemoArea => Object.hasOwn(DEMO_AREAS, v);
export const isDemoMode = (v: string): v is DemoMode => (DEMO_MODES as readonly string[]).includes(v);

export type DemoSource = "ai" | "tech" | "world";
export type DemoJob = { title: string; company: string; source: DemoSource; href: string; score: number; band: FitBand; check?: boolean; excerpt?: string };
export type DemoResult = { shown: DemoJob[]; locked: number[]; more: number };
type Fit = DemoJob & { createdAt: string };

/** The best DEMO_SHOWN fits, one per company first; the rest are counted, and the next few only by their score. */
export function pickDemo(fits: Fit[], shown = DEMO_SHOWN): DemoResult {
  const sorted = [...fits].sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  const picked: Fit[] = [];
  for (const f of sorted) if (picked.length < shown && !picked.some((p) => p.company === f.company)) picked.push(f);
  for (const f of sorted) if (picked.length < shown && !picked.includes(f)) picked.push(f);
  const rest = sorted.filter((f) => !picked.includes(f));
  return { shown: picked.map((f) => ({ title: f.title, company: f.company, source: f.source, href: f.href, score: f.score, band: f.band, ...(f.check ? { check: true as const } : {}), ...(f.excerpt ? { excerpt: f.excerpt } : {}) })), locked: rest.slice(0, DEMO_LOCKED_ROWS).map((f) => f.score), more: rest.length };
}

/** The demo answers as the App's scoring inputs (a profile with that profession, those kinds of work and that country). */
export function demoInputs(area: DemoArea, country: string) {
  const a = DEMO_AREAS[area];
  const roles = [...a.roles] as string[];
  const input = profileToPrefs({ targetRoles: roles, targetField: null, country, workAuth: [], languages: [], hoursPerWeek: null, minHourlyUsd: null });
  const terms: WorldTerms = worldTerms({ profession: a.profession, targetRoles: roles }, []);
  return { input, terms, chosen: new Set(roles) };
}

async function remoteFits(area: DemoArea, country: string, locale: string): Promise<Fit[]> {
  const { input, terms, chosen } = demoInputs(area, country);
  if (!input) return [];
  const techOn = await getTechSettings().then((s) => s.publicOn).catch(() => false);
  const region = regionsOf([country]).split(",").filter(Boolean);
  const [ai, tech] = await Promise.all([
    getActiveJobs(locale).catch(() => []),
    techOn ? loadTechRows({ regions: ["WW", ...region], take: TECH_POOL }).catch(() => []) : Promise.resolve([]),
  ]);
  const out: Fit[] = [];
  const profile = { country, workAuth: [], languages: [] };
  for (const m of matchJobs(ai, input.prefs, input.targetField)) {
    const title = m.job.translation?.title ?? m.job.enTitle ?? "";
    const c = engineCompat({ title: m.job.enTitle ?? title, company: m.job.company, body: `${m.job.translation?.summary ?? ""} ${m.job.translation?.description ?? ""}` }, m.score, m.reason.role, terms, chosen);
    const eligibility = canApply({ ...m.job, adRequirements: readAdRequirements(m.job.translation?.description ?? m.job.translation?.summary) }, profile);
    if (c.score === null || eligibility.status === "no") continue;
    out.push({ check: eligibility.status === "check", excerpt: eligibility.status === "check" ? eligibility.excerpt ?? undefined : undefined, title, company: m.job.company, source: "ai", href: `/jobs/${m.job.slug}`, score: c.score, band: fitBand(c.score), createdAt: new Date(m.job.createdAt).toISOString() });
  }
  for (const m of matchJobs(tech, input.prefs, input.targetField)) {
    const c = engineCompat({ title: m.job.title, company: m.job.company, body: m.job.translation?.description ?? "" }, m.score, m.reason.role, terms, chosen);
    const eligibility = canApply(m.job, profile, { platform: false });
    if (c.score === null || eligibility.status === "no") continue;
    out.push({ check: eligibility.status === "check", excerpt: eligibility.status === "check" ? eligibility.excerpt ?? undefined : undefined, title: m.job.title, company: m.job.company, source: "tech", href: `/jobs/tech-startups/${m.job.slug}`, score: c.score, band: fitBand(c.score), createdAt: m.job.createdAt });
  }
  return out;
}

async function worldFits(area: DemoArea, country: string, mode: WorldMode): Promise<Fit[]> {
  if (!worldEnabled()) return [];
  const { terms } = demoInputs(area, country);
  // The App's candidate read (world-feed.ts loadWorldCandidates): title words, newest first, LIMIT DEMO_WORLD_POOL.
  const words = [...terms.keywords, ...terms.roleKeywords];
  const rows = await loadWorldCandidates({ countries: [country], modes: [mode] }, words, [], DEMO_WORLD_POOL);
  return dedupeWorld(rows.map((w) => ({ w, score: pointsScore(worldExplain(w, terms).pts) }))).flatMap(({ w, score }) => {
    const eligibility = explicitAdEligibility(readAdRequirements(w.translation.description), country);
    if (score === null || eligibility?.status === "no") return [];
    const check = !eligibility || eligibility.status === "check";
    return [{ title: w.title, company: w.company, source: "world", href: `/jobs/worldwide/${w.slug}`, score, band: fitBand(score), createdAt: w.createdAt, check, excerpt: check ? eligibility?.excerpt ?? undefined : undefined }];
  });
}

const cache = new Map<string, { at: number; v: Promise<DemoResult> }>();
const CACHE_MS = 10 * 60_000;

/** The demo's answer. Unknown answers give null (the caller shows the error line). */
export async function demoMatches(locale: string, area: string, country: string, mode: string): Promise<DemoResult | null> {
  const cc = country.toUpperCase();
  if (!isDemoArea(area) || !isCountry(cc) || !isDemoMode(mode)) return null;
  const key = JSON.stringify([locale, area, cc, mode]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.v;
  const v = (mode === "remote" ? remoteFits(area, cc, locale) : worldFits(area, cc, mode)).then((fits) => pickDemo(fits));
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), v });
  v.catch(() => cache.delete(key));
  return v;
}
