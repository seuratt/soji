/**
 * Client-safe part of the Worldwide hubs (no database, no big lists): hub base paths and the header menu's ordering rules.
 * geo-hub-paths.ts re-exports all of it.
 */
export const GEO_HUB_BASE = "/jobs/worldwide";
export const COUNTRY_HUB_BASE = `${GEO_HUB_BASE}/country`;
export const WORLD_CITY_HUB_BASE = `${GEO_HUB_BASE}/city`;
export const COUNTRIES_INDEX = `${GEO_HUB_BASE}/countries`;
export const CITIES_INDEX = `${GEO_HUB_BASE}/cities`;

export type NavLink = { key: string; href: string; label: string; /** Cities: the city's country (visitor ordering). */ country?: string };
export type WorldNavData = {
  allJobs: string;
  /** Top countries by roles, then most searched (no duplicates, no counts). */
  countries: NavLink[];
  cities: NavLink[];
  /** Countries the visitor's own country can be picked from (code → link), for the first row once /api/geo-country answers. */
  visitor: NavLink[];
  labels: { countries: string; cities: string; allCountries: string; allCities: string; yourCountry: string; toggle: string };
};

/** Desktop order once the visitor's country is known: it goes first and is not repeated. */
export function withVisitor(nav: Pick<WorldNavData, "countries" | "visitor">, visitorCode: string | null): NavLink[] {
  const own = visitorCode ? nav.visitor.find((l) => l.key === visitorCode.toUpperCase()) : undefined;
  return own ? [own, ...nav.countries.filter((l) => l.key !== own.key)] : nav.countries;
}

/** Cities once the visitor's country is known: that country's cities from the list first (PT → Lisboa, Porto), no repeats. */
export function citiesWithVisitor(cities: NavLink[], visitorCode: string | null): NavLink[] {
  const v = visitorCode?.toUpperCase();
  if (!v) return cities;
  const own = cities.filter((c) => c.country === v);
  return own.length ? [...own, ...cities.filter((c) => c.country !== v)] : cities;
}

/** Mobile accordion: "All jobs" + at most 12 links in all (5 countries, 4 cities, the two "see all" links). */
export function mobileNav(nav: Pick<WorldNavData, "countries" | "visitor" | "cities">, visitorCode: string | null) {
  return { countries: withVisitor(nav, visitorCode).slice(0, 5), cities: citiesWithVisitor(nav.cities, visitorCode).slice(0, 4) };
}

