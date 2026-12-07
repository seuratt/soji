import { CITIES, type City } from "@/lib/tech-jobs/cities";
import { hiddenCountry } from "@/lib/geo/guard";
import { visaCountryFromSlug, visaCountrySlug } from "./visa-copy";
import { WORLD_LIST_INDEXED } from "./copy";

/**
 * Worldwide country and city hubs (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 §6, ANALISE_SEO_MENUS_PAIS_CIDADE_2026-12-05).
 * Pure helpers (no database): paths, which hubs are indexable, the sitemap selection and the header menu lists.
 *
 * URL scheme (each page is its own canonical):
 *   /jobs/worldwide/country/{country}   every open Worldwide role in one country ("portugal", the visa hubs' slug)
 *   /jobs/worldwide/city/{city}         every open Worldwide role in one of the 40 hub cities ("lisbon")
 *   /jobs/worldwide/countries           A–Z of the country hubs
 *   /jobs/worldwide/cities              A–Z of the city hubs
 * They do not compete with /jobs/country/{country} (AI-training projects open to people in a country, another intent) nor
 * with /jobs/tech-startups/city/{city} (startup boards only): each links to the other instead of sharing a canonical.
 */
export { GEO_HUB_BASE, COUNTRY_HUB_BASE, WORLD_CITY_HUB_BASE, COUNTRIES_INDEX, CITIES_INDEX } from "./geo-hub-nav";
import { COUNTRY_HUB_BASE, WORLD_CITY_HUB_BASE } from "./geo-hub-nav";
import type { NavLink, WorldNavData } from "./geo-hub-nav";
export type { NavLink, WorldNavData } from "./geo-hub-nav";
export { withVisitor, mobileNav } from "./geo-hub-nav";

export const countryHubPath = (code: string) => `${COUNTRY_HUB_BASE}/${visaCountrySlug(code)}`;
export const worldCityHubPath = (slug: string) => `${WORLD_CITY_HUB_BASE}/${slug}`;
export const countryFromHubSlug = (slug: string) => visaCountryFromSlug(slug);

/** Below this many open roles a hub is noindex (same bar as the Tech city hubs: CITY_MIN_ROLES, spec 10+). */
export const GEO_HUB_MIN_ROLES = 10;
/** Roles shown on a hub page. */
export const GEO_HUB_LIMIT = 30;

export type CountryCount = { code: string; n: number };
/** Snapshot `worldCities`: per hub city, open roles and the newest ids (scripts/world-snapshots.ts). */
export type WorldCitySummary = { n: number; ids: string[] };

export const geoHubIndexable = (n: number) => n >= GEO_HUB_MIN_ROLES;
/** Languages the hubs and A–Z pages are indexed in (Pedro 2026-12-05: like the Worldwide list); the others are noindex, out of hreflang and sitemaps. */
export const GEO_HUB_INDEXED: string[] = [...WORLD_LIST_INDEXED];

/** Country hubs that exist: a real code with roles, not hidden by the guard (VA, NC… until the backfill). */
export function hubCountries(counts: CountryCount[], env: NodeJS.ProcessEnv = process.env): CountryCount[] {
  const seen = new Set<string>();
  return counts.filter((c) => {
    if (!/^[A-Z]{2}$/.test(c.code) || c.n <= 0 || seen.has(c.code) || hiddenCountry(c.code, c.n, { env: env.WORLD_GEO_GUARD })) return false;
    seen.add(c.code);
    return true;
  });
}

export function hubCities(sums: Record<string, WorldCitySummary>): { city: City; n: number }[] {
  return CITIES.map((city) => ({ city, n: sums[city.slug]?.n ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
}

function envInt(raw: string | undefined, def: number) {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : def;
}

/**
 * Hubs in the sitemap: indexable ones only, the biggest first, capped (WORLD_HUB_SITEMAP_COUNTRIES, default 60;
 * WORLD_HUB_SITEMAP_CITIES, default 40).
 */
export function sitemapHubs(counts: CountryCount[], sums: Record<string, WorldCitySummary>, env: NodeJS.ProcessEnv = process.env) {
  const countries = hubCountries(counts, env).filter((c) => geoHubIndexable(c.n)).sort((a, b) => b.n - a.n).slice(0, envInt(env.WORLD_HUB_SITEMAP_COUNTRIES, 60));
  const cities = hubCities(sums).filter((x) => geoHubIndexable(x.n)).slice(0, envInt(env.WORLD_HUB_SITEMAP_CITIES, 40));
  return {
    countries: countries.map((c) => countryHubPath(c.code)),
    cities: cities.map((x) => worldCityHubPath(x.city.slug)),
  };
}

/**
 * "Most searched" countries for the header menu: this default (Pedro 2026-12-05) until scripts/world-nav-searched.ts has
 * stored a weekly list (AppSetting world_nav_searched, from our page counter and optional GSC exports); env
 * WORLD_NAV_SEARCHED=PT,BR,… overrides both.
 */
export const DEFAULT_SEARCHED = ["PT", "BR", "US", "GB", "ES", "DE", "CA", "IN", "FR", "NL"];
export function searchedCountries(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = (env.WORLD_NAV_SEARCHED ?? "").split(",").map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));
  return raw.length ? raw : DEFAULT_SEARCHED;
}

/**
 * The header menu lists, built once on the server from the snapshot counts (no query per request): 5 countries with the
 * most roles, then 5 most searched not already listed; 8 cities with the most roles. Only hubs that exist are linked.
 */
export function buildWorldNav(input: {
  counts: CountryCount[];
  cities: Record<string, WorldCitySummary>;
  searched: string[];
  countryName: (code: string) => string;
  cityName: (c: City) => string;
  labels: WorldNavData["labels"];
  allJobs: string;
  env?: NodeJS.ProcessEnv;
}): WorldNavData {
  // Only indexable hubs (10+ roles): the menu never sends people or crawlers to a thin noindex page.
  const available = hubCountries(input.counts, input.env).filter((c) => geoHubIndexable(c.n)).sort((a, b) => b.n - a.n);
  const has = new Set(available.map((c) => c.code));
  const top = available.slice(0, 5).map((c) => c.code);
  const searched = input.searched.filter((c) => has.has(c) && !top.includes(c)).slice(0, 5);
  const link = (code: string): NavLink => ({ key: code, href: countryHubPath(code), label: input.countryName(code) });
  const cities = hubCities(input.cities).filter((x) => geoHubIndexable(x.n)).slice(0, 8).map((x) => ({ key: x.city.slug, href: worldCityHubPath(x.city.slug), label: input.cityName(x.city), country: x.city.country }));
  return {
    allJobs: input.allJobs,
    countries: [...top, ...searched].map(link),
    cities,
    // Visitor's own country: any country with an indexable hub (the top 60 at most keeps the page payload small).
    visitor: available.slice(0, 60).map((c) => link(c.code)),
    labels: input.labels,
  };
}

/** Same place name in two spellings ("Singapura" and "Singapura", "Luxembourg"/"Luxembourg"): a city-state. */
export const sameName = (a: string, b: string) => {
  const f = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return f(a) === f(b);
};

/** Groups A–Z by the first letter of the localised name (accents folded). */
export function azGroups<T>(items: T[], name: (x: T) => string, locale: string): [string, T[]][] {
  const collator = new Intl.Collator(locale === "pt" ? "pt-PT" : locale);
  const sorted = [...items].sort((a, b) => collator.compare(name(a), name(b)));
  const groups = new Map<string, T[]>();
  for (const x of sorted) {
    const first = name(x).normalize("NFD").replace(/\p{M}/gu, "").charAt(0).toUpperCase() || "#";
    const key = /\p{L}/u.test(first) ? first : "#";
    groups.set(key, [...(groups.get(key) ?? []), x]);
  }
  return [...groups];
}
