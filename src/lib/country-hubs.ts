import { hubIndexable } from "./hub-intro";
import { platformOf } from "./pay-index";

/**
 * Indexing of the AI job pages by country (/jobs/country/{slug}).
 * General rule: indexed in every language once enough roles are specific to the country (hubIndexable of `own`), so the site
 * never publishes a set of near-identical "worldwide roles" pages.
 * Priority markets (diagnosis 2026-12-22): the countries most of the audience comes from, whose roles are nearly all worldwide.
 * They are indexed in English only, on the roles that accept the country, and carry a paragraph of their own numbers.
 * Keep this list short: each entry must be a market people really search from, not a way around the general rule.
 */
export const PRIORITY_COUNTRY_HUBS: readonly string[] = ["nigeria", "philippines"];

export type CountryIndexing = "all" | "en" | "none";

/** `own`: roles that name the country or need its language. `eligible`: every open role that accepts the country. */
export function countryIndexing(slug: string, own: number, eligible: number): CountryIndexing {
  if (hubIndexable(own)) return "all";
  return PRIORITY_COUNTRY_HUBS.includes(slug) && hubIndexable(eligible) ? "en" : "none";
}

export const countryIndexedIn = (mode: CountryIndexing, locale: string) => mode === "all" || (mode === "en" && locale === "en");

/** The country's own numbers for a priority page (English only): how many roles accept it, how, and on which platforms. */
export function countryFactsLine(country: string, open: { company: string }[], specific: number): string {
  const byPlatform = new Map<string, number>();
  for (const j of open) byPlatform.set(platformOf(j.company), (byPlatform.get(platformOf(j.company)) ?? 0) + 1);
  const platforms = [...byPlatform.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([name, n]) => `${name} (${n})`);
  const worldwide = open.length - specific;
  const named = specific > 0 ? ` and ${specific} ${specific === 1 ? "names" : "name"} ${country} or its region` : "";
  return `${open.length} open AI training roles accept applicants from ${country} today: ${worldwide} ${worldwide === 1 ? "is" : "are"} open worldwide${named}. By platform: ${platforms.join(", ")}.`;
}
