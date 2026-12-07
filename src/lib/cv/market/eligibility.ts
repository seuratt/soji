import { countryCode } from "@/lib/location";
import { parseLocation } from "@/lib/geo/parse-location";
import type { MarketJob } from "./types";

const COUNTRY_ALIASES: Record<string, string> = {
  turkey: "TR", turkiye: "TR", russia: "RU", "south korea": "KR", korea: "KR", vietnam: "VN", "czech republic": "CZ", czechia: "CZ",
  "ivory coast": "CI", macedonia: "MK", "north macedonia": "MK", holland: "NL", brasil: "BR", deutschland: "DE", uae: "AE",
  "hong kong": "HK", taiwan: "TW", "cabo verde": "CV", "cape verde": "CV", swaziland: "SZ", burma: "MM",
};

function nameToCode(phrase: string): string | undefined {
  return COUNTRY_ALIASES[phrase] ?? countryCode(phrase);
}

/**
 * ISO codes a job is open to (remote) or located in, from its location text. "worldwide" only when the text says so.
 * Regions expand to member countries; unknown or ambiguous text gives [] (never worldwide). Countries come in the order
 * of the locations, so the first one is the country of the first location. The reading itself is in
 * src/lib/geo/parse-location.ts (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05: "Charlotte, NC" is the US, not New Caledonia).
 */
export function countriesFromLocation(raw: string): string[] | "worldwide" {
  return parseLocation(raw).countries;
}

/** Union of several eligibility results; one "worldwide" makes the whole worldwide. */
export function mergeCountries(parts: (string[] | "worldwide")[]): string[] | "worldwide" {
  if (parts.includes("worldwide")) return "worldwide";
  return [...new Set(parts.flat())];
}

/** Country names from a structured field (Himalayas lists them one by one). */
export function countriesFromNames(names: string[]): string[] | "worldwide" {
  return mergeCountries(
    names.map((n) => {
      const code = nameToCode(n.trim().toLowerCase());
      return code ? [code] : countriesFromLocation(n);
    }),
  );
}

/**
 * Can someone who chose these countries apply? Worldwide jobs: yes. Restricted jobs: only when one chosen country is listed.
 * `anywhere` (the person chose "anywhere") with no country of their own only fits worldwide jobs, because a
 * restricted job would need them to prove where they live.
 */
export function isOpenTo(job: Pick<MarketJob, "countries">, countries: string[], anywhere: boolean): boolean {
  if (job.countries === "worldwide") return true;
  if (anywhere && countries.length === 0) return false;
  return countries.some((c) => job.countries.includes(c));
}
