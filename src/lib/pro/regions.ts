import type { Price } from "./waves";

/**
 * Regional pricing (owner decision 2026-11-13): 50% in low and lower-middle income countries (World Bank FY2026 groups) plus the
 * large traffic markets named in the decision (BR, ID, CO, MX, AR, ZA). Eligibility trusts the profile country and the visitor's
 * IP country (owner choice: no card check).
 */
export const REGIONAL_COUNTRIES: ReadonlySet<string> = new Set([
  // Named in the decision
  "BR", "IN", "PH", "NG", "ID", "PK", "VN", "EG", "KE", "CO", "MX", "AR", "MA", "BD", "GH", "ZA",
  // World Bank low income
  "AF", "BF", "BI", "CD", "CF", "ER", "ET", "GM", "GN", "GW", "KP", "LR", "MG", "ML", "MW", "MZ", "NE", "RW", "SD", "SL", "SO", "SS", "SY", "TD", "TG", "UG", "YE",
  // World Bank lower-middle income
  "AO", "BJ", "BO", "BT", "CG", "CI", "CM", "CV", "DJ", "DZ", "FM", "HN", "HT", "IR", "KG", "KH", "KI", "KM", "LA", "LB", "LK", "LS", "MM", "MR", "NI", "NP", "PG", "PS", "SB", "SN", "ST", "SZ", "TJ", "TL", "TN", "TZ", "UZ", "VU", "WS", "ZM", "ZW",
]);

/** Regional price of each price group (cents): 19→9, 24→12, 29→14 a month; 190→90, 240→120, 290→140 a year. */
const REGIONAL: Record<number, number> = { 1900: 900, 19000: 9000, 2400: 1200, 24000: 12000, 2900: 1400, 29000: 14000 };

export const isRegionalCountry = (c: string | null | undefined) => !!c && REGIONAL_COUNTRIES.has(c.toUpperCase());

/**
 * Both signals must agree when both exist: the profile country and the IP country are in the list. Without a profile (public
 * pages) the IP decides; without an IP country (no CDN header) the profile decides.
 */
export function regionalEligible(profileCountry: string | null | undefined, ipCountry: string | null | undefined): boolean {
  const p = profileCountry ? isRegionalCountry(profileCountry) : null;
  const i = ipCountry ? isRegionalCountry(ipCountry) : null;
  if (p === null && i === null) return false;
  return p !== false && i !== false;
}

export function regionalPrice(price: Price): Price {
  return { month: REGIONAL[price.month] ?? Math.round(price.month / 2), year: REGIONAL[price.year] ?? Math.round(price.year / 2) };
}

/** Country of the request from the host/CDN headers (Hostinger CDN, Cloudflare, Vercel). */
export function countryFromHeaders(h: Headers): string | null {
  for (const k of ["x-hcdn-country", "cf-ipcountry", "x-vercel-ip-country", "x-country-code"]) {
    const v = h.get(k)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v) && v !== "XX") return v;
  }
  return null;
}
