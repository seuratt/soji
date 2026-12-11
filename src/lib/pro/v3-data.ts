import { prisma } from "@/lib/prisma";
import { getActiveJobs } from "@/lib/jobs";
import { openToCountry } from "@/lib/pay-index";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { regionOfCountry } from "@/lib/tech-jobs/classify";
import { worldEnabled } from "@/lib/world/db";
import { readSnapshot, type WorldFacets } from "@/lib/world/queries";
import { PRO_NORMAL, type Price } from "@/lib/pro/waves";
import { regionalPrice } from "@/lib/pro/regions";

/**
 * Real data for the /pro v3 landing (Pedro 2026-12-11: "em produção, tudo a 100%"). Nothing here is sample data:
 *   - the quiz and the hero list show open roles from the job board (AI) and Tech & Startups, filtered by who they accept;
 *   - the map reads the Worldwide snapshot (`snap:facets`: roles per country and per remote region), never a live count;
 *   - prices are the normal Pro prices, regional when the visitor's country is on the regional list.
 * The role pool is cached for 30 minutes per language, so the page (force-dynamic) does not query per request.
 */

/** Countries the visitor can pick on the map (Pedro 2026-12-11: +US, BR, NG) and, the first 7, in the quiz. ISO-2. */
export const MAP_ORIGINS = ["GB", "US", "BR", "NG", "PT", "ES", "FR", "DE", "IT", "IN"] as const;
export const QUIZ_ORIGINS = ["GB", "PT", "ES", "FR", "DE", "IT", "IN"] as const;
export type Origin = (typeof MAP_ORIGINS)[number];

/** Quiz fields, in the order of the chips: Tech & Startups, AI, Support, Data. */
export const QUIZ_FIELDS = ["tech", "ai", "support", "data"] as const;
export type QuizField = (typeof QUIZ_FIELDS)[number];

export type Mode = "remote" | "hybrid" | "onsite";
/** One role card: title, employer, place line, mode, link (site path, no locale prefix). */
export type ProRole = { title: string; company: string; place: string; mode: Mode; href: string };

/** Default country of the page: the visitor's own when it is one of the map's, else the page language's. */
export function defaultOrigin(ipCountry: string | null, locale: string): Origin {
  const ip = (ipCountry ?? "").toUpperCase();
  if ((MAP_ORIGINS as readonly string[]).includes(ip)) return ip as Origin;
  return ({ pt: "PT", es: "ES", fr: "FR", de: "DE", it: "IT", hi: "IN" } as Record<string, Origin>)[locale] ?? "GB";
}

export const modeOf = (location: string, remote = false): Mode => (/hybrid|híbrido|hibrido|hybride|ibrido/i.test(location) ? "hybrid" : remote || /remote|remoto|anywhere|worldwide|télétravail|telelavoro/i.test(location) ? "remote" : "onsite");

/** Is a Tech & Startups role open to someone living in `iso`? Worldwide, the country named, or a remote role for its region. */
export function techOpenTo(job: { countries: unknown; regions: string; location: string }, iso: string): boolean {
  const list = Array.isArray(job.countries) ? (job.countries as unknown[]).map((c) => String(c).toUpperCase()) : [];
  if (list.includes("WORLDWIDE") || list.includes(iso)) return true;
  const region = regionOfCountry(iso);
  return !!region && job.regions.includes(`,${region},`) && modeOf(job.location) === "remote";
}

/** Tech area → quiz field (engineering, product and the rest are "Tech & Startups"). */
export const fieldOfArea = (area: string): QuizField => (area === "support" ? "support" : area === "data" ? "data" : "tech");

/** Per day / per month figures shown under the price (month ÷ 30, year ÷ 365 and ÷ 12), in cents, rounded. */
export function perDay(price: Price) {
  return { monthDay: Math.round(price.month / 30), yearDay: Math.round(price.year / 365), yearMonth: Math.round(price.year / 12) };
}

export function proPrice(regional: boolean): Price {
  return regional ? regionalPrice(PRO_NORMAL) : PRO_NORMAL;
}

/** Up to `n` roles per (country, field), the newest first, each role once per list. */
export function pickRoles<J extends ProRole & { field: QuizField; openTo: (iso: string) => boolean }>(pool: J[], origins: readonly string[], n = 3) {
  const out: Record<string, Record<QuizField, ProRole[]>> = {};
  for (const iso of origins) {
    const byField = { tech: [], ai: [], support: [], data: [] } as Record<QuizField, ProRole[]>;
    for (const j of pool) {
      const list = byField[j.field];
      if (list.length >= n || !j.openTo(iso)) continue;
      if (list.some((r) => r.title === j.title && r.company === j.company)) continue;
      list.push({ title: j.title, company: j.company, place: j.place, mode: j.mode, href: j.href });
    }
    out[iso] = byField;
  }
  return out;
}

type PoolRole = ProRole & { field: QuizField; openTo: (iso: string) => boolean };

async function loadPool(locale: string): Promise<PoolRole[]> {
  const techOn = await getTechSettings().then((s) => s.publicOn).catch(() => false);
  const sel = { slug: true, title: true, company: true, location: true, countries: true, regions: true, area: true } as const;
  const [ai, ...tech] = await Promise.all([
    getActiveJobs(locale).catch(() => []),
    ...(techOn
      ? (["engineering", "product", "data", "support"] as const).map((area) =>
          prisma.techJob.findMany({ where: { closedAt: null, area }, select: sel, orderBy: { firstSeenAt: "desc" }, take: 400 }).catch(() => []),
        )
      : []),
  ]);
  const aiRoles: PoolRole[] = ai.map((j) => ({
    title: j.translation?.title ?? j.enTitle,
    company: j.company,
    place: j.location,
    mode: modeOf(j.location, j.remote),
    href: `/jobs/${j.slug}`,
    field: "ai" as const,
    openTo: (iso: string) => openToCountry(j, iso),
  }));
  const techRoles: PoolRole[] = tech.flat().map((j) => ({
    title: j.title,
    company: j.company,
    place: j.location,
    mode: modeOf(j.location),
    href: `/jobs/tech-startups/${j.slug}`,
    field: fieldOfArea(j.area),
    openTo: (iso: string) => techOpenTo(j, iso),
  }));
  return [...aiRoles, ...techRoles].filter((r) => r.title && r.company);
}

const ROLES_TTL = 30 * 60_000;
const rolesMemo = new Map<string, { at: number; v: Record<string, Record<QuizField, ProRole[]>> }>();

/** Three open roles per (map country, field), cached 30 minutes per language. A failed read gives empty lists, never an error. */
export async function proRoles(locale: string) {
  const m = rolesMemo.get(locale);
  if (m && Date.now() - m.at < ROLES_TTL) return m.v;
  const v = pickRoles(await loadPool(locale).catch(() => []), MAP_ORIGINS, 4);
  rolesMemo.set(locale, { at: Date.now(), v });
  return v;
}

/** Map: open Worldwide roles per country (where the role is) and remote roles open per region (incl. worldwide ones). */
export type ProMap = { countries: { code: string; n: number }[]; regions: Record<string, number>; modes: Record<string, number> };

export async function proMap(): Promise<ProMap | null> {
  if (!worldEnabled()) return null;
  const f = await readSnapshot<(WorldFacets & { countryAll?: { code: string; n: number }[] }) | null>("facets", null);
  if (!f) return null;
  const countries = (f.countryAll ?? f.country ?? []).filter((c) => c.n > 0 && /^[A-Z]{2}$/.test(c.code));
  if (!countries.length) return null;
  return { countries, regions: f.region ?? {}, modes: f.mode ?? {} };
}
