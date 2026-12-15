import { describe, expect, it, vi, beforeEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildWorldNav, countryHubPath, geoHubIndexable, hubCountries, mobileNav, searchedCountries, sitemapHubs, withVisitor, worldCityHubPath,
  COUNTRIES_INDEX, CITIES_INDEX, DEFAULT_SEARCHED, azGroups, type WorldNavData,
} from "./geo-hub-paths";
import { cityFtQuery } from "./geo-hubs-snapshot";
import { CITIES } from "@/lib/tech-jobs/cities";
import { groupOf } from "@/lib/sitemap-groups";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => createElement("a", { href, className }, children),
  usePathname: () => "/",
}));
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/hooks/use-saved-jobs", () => ({ useSavedJobs: () => ({ saved: [] }) }));
const appSetting = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { appSetting } }));

const counts = [
  { code: "US", n: 2_000_000 }, { code: "DE", n: 900_000 }, { code: "GB", n: 400_000 }, { code: "FR", n: 300_000 },
  { code: "VA", n: 60_000 }, // Virginia stored as the Vatican: hidden until the backfill
  { code: "IN", n: 250_000 }, { code: "CA", n: 200_000 }, { code: "ES", n: 90_000 }, { code: "PT", n: 20_000 },
  { code: "BR", n: 15_000 }, { code: "NL", n: 50_000 }, { code: "LU", n: 5 }, { code: "XX", n: 0 },
];
const cities = Object.fromEntries(CITIES.slice(0, 12).map((c, i) => [c.slug, { n: (12 - i) * 100, ids: [`id-${i}`] }]));
cities[CITIES[3].slug] = { n: 4, ids: ["small"] }; // below the index bar
const labels = { countries: "Countries", cities: "Cities", allCountries: "See all countries", allCities: "See all cities", yourCountry: "Your country", toggle: "Countries and cities" };
const nav = (): WorldNavData => buildWorldNav({ counts, cities, searched: DEFAULT_SEARCHED, countryName: (c) => `name-${c}`, cityName: (c) => c.name, labels, allJobs: "All jobs" });

describe("hub paths", () => {
  it("uses the visa hubs' English slug and the Tech city slugs", () => {
    expect(countryHubPath("PT")).toBe("/jobs/worldwide/country/portugal");
    expect(countryHubPath("GB")).toBe("/jobs/worldwide/country/united-kingdom");
    expect(worldCityHubPath("lisbon")).toBe("/jobs/worldwide/city/lisbon");
    expect(geoHubIndexable(9)).toBe(false);
    expect(geoHubIndexable(10)).toBe(true);
  });
  it("leaves out hidden, empty and impossible codes", () => {
    const codes = hubCountries(counts).map((c) => c.code);
    expect(codes).not.toContain("VA");
    expect(codes).not.toContain("XX");
    expect(codes).toContain("US");
  });
  it("sitemap: indexable hubs only, biggest first, capped by env", () => {
    const all = sitemapHubs(counts, cities, {} as NodeJS.ProcessEnv);
    expect(all.countries[0]).toBe("/jobs/worldwide/country/united-states");
    expect(all.countries.some((p) => p.endsWith("/vatican-city"))).toBe(false);
    expect(all.countries.some((p) => p.endsWith("/luxembourg"))).toBe(false); // 5 roles: noindex, not in the sitemap
    expect(all.cities).not.toContain(worldCityHubPath(CITIES[3].slug));
    const capped = sitemapHubs(counts, cities, { WORLD_HUB_SITEMAP_COUNTRIES: "3", WORLD_HUB_SITEMAP_CITIES: "2" } as unknown as NodeJS.ProcessEnv);
    expect(capped.countries).toHaveLength(3);
    expect(capped.cities).toHaveLength(2);
  });
  it("hub pages fall in the lists sitemap group", () => {
    expect(groupOf("https://hiring.sojistudio.com/pt/jobs/worldwide/country/portugal")).toBe("lists-pt");
    expect(groupOf("https://hiring.sojistudio.com/jobs/worldwide/cities")).toBe("lists-en");
  });
  it("groups A–Z with accents folded", () => {
    const g = azGroups(["Österreich", "Albania", "Österreich2", "Brasil"], (x) => x, "de");
    expect(g.map(([k]) => k)).toEqual(["A", "B", "O"]);
  });
  it("full-text query skips spellings with words the index does not hold", () => {
    expect(cityFtQuery(CITIES.find((c) => c.slug === "san-francisco")!)).toBe('"San Francisco"');
    expect(cityFtQuery(CITIES.find((c) => c.slug === "new-york")!)).toBe('"New York" "NYC" "Manhattan" "Brooklyn"');
  });
});

describe("header menu lists", () => {
  it("top 5 by roles, then most searched without duplicates, no hidden codes, no counts", () => {
    const n = nav();
    const keys = n.countries.map((l) => l.key);
    expect(keys.slice(0, 5)).toEqual(["US", "DE", "GB", "FR", "IN"]);
    expect(keys.slice(5)).toEqual(["PT", "BR", "ES", "CA", "NL"]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain("VA");
    expect(n.countries.every((l) => !/\d/.test(l.label))).toBe(true);
    expect(n.cities).toHaveLength(8);
    expect(n.cities.map((l) => l.key)).not.toContain(CITIES[3].slug); // 4 roles: noindex hub, not in the menu
    expect(n.cities[0].href).toBe(worldCityHubPath(CITIES[0].slug));
  });
  it("searched list can be overridden by env", () => {
    expect(searchedCountries({ WORLD_NAV_SEARCHED: "pt, mx ,zzz" } as unknown as NodeJS.ProcessEnv)).toEqual(["PT", "MX"]);
    expect(searchedCountries({} as NodeJS.ProcessEnv)).toEqual(DEFAULT_SEARCHED);
  });
  it("puts the visitor's country first once known, without repeating it", () => {
    const n = nav();
    expect(withVisitor(n, "pt").map((l) => l.key).slice(0, 2)).toEqual(["PT", "US"]);
    expect(withVisitor(n, "PT").filter((l) => l.key === "PT")).toHaveLength(1);
    expect(withVisitor(n, "LU")).toEqual(n.countries); // no indexable hub: the list stays
    expect(withVisitor(n, null)).toEqual(n.countries);
  });
  it("mobile keeps at most 12 links (5 countries, 4 cities, 2 see-all, All jobs)", () => {
    const m = mobileNav(nav(), "MX");
    expect(m.countries.length + m.cities.length + 2 + 1).toBeLessThanOrEqual(12);
  });
});

describe("dropdown rendering", () => {
  it("panel: All jobs first, countries then cities, see-all links, no counts", async () => {
    const { WorldNavPanel } = await import("@/components/world-nav-menu");
    const html = renderToStaticMarkup(createElement(WorldNavPanel, { nav: nav(), visitor: "PT", variant: "desktop" }));
    expect(html.indexOf("All jobs")).toBeLessThan(html.indexOf("name-PT"));
    expect(html.indexOf('href="/jobs/worldwide"')).toBeGreaterThan(-1);
    expect(html.indexOf("name-PT")).toBeLessThan(html.indexOf("name-US"));
    expect(html).toContain("Your country");
    expect(html).toContain(`href="${COUNTRIES_INDEX}"`);
    expect(html).toContain(`href="${CITIES_INDEX}"`);
    expect(html).not.toMatch(/\(\d/);
    const mobile = renderToStaticMarkup(createElement(WorldNavPanel, { nav: nav(), visitor: null, variant: "mobile" }));
    expect((mobile.match(/<a /g) ?? []).length).toBeLessThanOrEqual(12);
  });
  it("header (Pedro 2026-12-15): Jobs worldwide has a countries/cities submenu only with the geo hubs switch", async () => {
    const { SiteHeader } = await import("@/components/site-header");
    const plain = renderToStaticMarkup(createElement(SiteHeader, { worldLabel: "Worldwide jobs" }));
    expect(plain).toMatch(/<a href="\/jobs\/worldwide"[^>]*>.*?Worldwide jobs<\/a>/);
    expect(plain).not.toContain('aria-label="Countries and cities"');
    const geo = renderToStaticMarkup(createElement(SiteHeader, { worldLabel: "Worldwide jobs", worldMenu: nav() }));
    expect(geo).toMatch(/<a href="\/jobs\/worldwide"[^>]*>.*?Worldwide jobs<\/a><button[^>]*aria-expanded="false"[^>]*aria-label="Countries and cities"/);
    // Closed: the flyout is in the HTML but hidden and empty (the links are rendered on open, after the visitor's country).
    expect(geo).toMatch(/<div id="[^"]+" hidden="" data-side="right"[^>]*>/);
    expect(geo).not.toContain("name-US");
  });
  it("flyout panel (no All jobs link) and mobile accordion lists (5 countries, 4 cities, 2 see-all)", async () => {
    const { WorldNavPanel } = await import("@/components/world-nav-menu");
    const flyout = renderToStaticMarkup(createElement(WorldNavPanel, { nav: nav(), visitor: "PT", variant: "desktop", withAll: false }));
    expect(flyout).not.toContain("All jobs");
    expect(flyout.indexOf("name-PT")).toBeLessThan(flyout.indexOf("name-US"));
    expect(flyout).toContain(`href="${COUNTRIES_INDEX}"`);
    expect(flyout).toContain(`href="${CITIES_INDEX}"`);
    const mobile = renderToStaticMarkup(createElement(WorldNavPanel, { nav: nav(), visitor: null, variant: "mobile", withAll: false }));
    expect((mobile.match(/<a /g) ?? []).length).toBe(5 + 4 + 2);
  });
  it("cities of the visitor's country come first, once (Pedro 2026-12-05)", async () => {
    const { citiesWithVisitor } = await import("./geo-hub-nav");
    const list = [
      { key: "london", href: "/l", label: "London", country: "GB" },
      { key: "lisbon", href: "/li", label: "Lisboa", country: "PT" },
      { key: "paris", href: "/p", label: "Paris", country: "FR" },
      { key: "porto", href: "/po", label: "Porto", country: "PT" },
    ];
    expect(citiesWithVisitor(list, "PT").map((c) => c.key)).toEqual(["lisbon", "porto", "london", "paris"]);
    expect(citiesWithVisitor(list, "DE").map((c) => c.key)).toEqual(["london", "lisbon", "paris", "porto"]);
    expect(citiesWithVisitor(list, null)).toBe(list);
    expect(nav().cities.every((c) => /^[A-Z]{2}$/.test(c.country ?? ""))).toBe(true);
  });
});

describe("switch", () => {
  beforeEach(async () => {
    (await import("./geo-hubs")).resetWorldNavCache();
    appSetting.findUnique.mockReset();
  });
  it("is off by default and reads AppSetting world_geo_hubs", async () => {
    const { getWorldGeoHubsOn } = await import("./geo-hubs");
    appSetting.findUnique.mockResolvedValue(null);
    expect(await getWorldGeoHubsOn({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe(false);
    expect(appSetting.findUnique).toHaveBeenCalledWith({ where: { key: "world_geo_hubs" } });
  });
  it("env on only outside production; off always wins", async () => {
    const { getWorldGeoHubsOn, resetWorldNavCache } = await import("./geo-hubs");
    appSetting.findUnique.mockResolvedValue({ value: "true" });
    expect(await getWorldGeoHubsOn({ NODE_ENV: "production", WORLD_GEO_HUBS: "off" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    resetWorldNavCache();
    appSetting.findUnique.mockResolvedValue(null);
    expect(await getWorldGeoHubsOn({ NODE_ENV: "production", WORLD_GEO_HUBS: "on" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(await getWorldGeoHubsOn({ NODE_ENV: "development", WORLD_GEO_HUBS: "on" } as unknown as NodeJS.ProcessEnv)).toBe(true);
  });
});

describe("hub page helpers (UX QA 2026-12-05)", () => {
  it("merges copies of one role into one card with the number of other places", async () => {
    const { mergeCopies } = await import("./geo-hubs");
    const out = mergeCopies([
      { id: "1", title: "Nurse", company: "Acme", location: "Porto" }, { id: "2", title: "nurse ", company: "ACME", location: "Braga" },
      { id: "3", title: "Driver", company: "Acme", location: "Porto" }, { id: "4", title: "Nurse", company: "Acme", location: "Faro" },
    ]);
    expect(out.map((r) => [r.id, r.copies])).toEqual([["1", 2], ["3", 0]]);
  });
  it("copies in the same place merge without a badge; a city hub treats every spelling of its city as one place (QA B round 3)", async () => {
    const { mergeCopies } = await import("./geo-hubs");
    const same = [{ id: "1", title: "Cook", company: "Dup", location: "Lisbon, Portugal" }, { id: "2", title: "Cook", company: "Dup", location: "lisbon, portugal" }, { id: "3", title: "Cook", company: "Dup", location: "Muenchen" }, { id: "4", title: "Cook", company: "Dup", location: "München" }];
    expect(mergeCopies(same).map((r) => r.copies)).toEqual([1]);
    const city = [{ id: "1", title: "Cook", company: "Dup", location: "Lisbon, Portugal" }, { id: "2", title: "Cook", company: "Dup", location: "Lisboa" }, { id: "3", title: "Cook", company: "Dup", location: "Lisbon - Store 12" }];
    expect(mergeCopies(city).map((r) => r.copies)).toEqual([0]);
    expect(mergeCopies([...city, { id: "4", title: "Cook", company: "Dup", location: "Lisbon; Porto" }]).map((r) => r.copies)).toEqual([1]);
    // QA B round 4: the country hub uses the same key ("Munich" = "München"; "Lisbon, Portugal" = "Lisbon").
    // QA B round 5: the state is part of a US/CA/AU place; a town written without it is the same place.
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Portland, OR" }, { id: "2", title: "Cook", company: "Dup", location: "Portland, ME" }]).map((r) => r.copies)).toEqual([1]);
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Portland, OR" }, { id: "2", title: "Cook", company: "Dup", location: "Portland, OR, United States" }, { id: "3", title: "Cook", company: "Dup", location: "Portland" }]).map((r) => r.copies)).toEqual([0]);
    // QA B round 6: a state by code or by name is one state.
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Portland, OR" }, { id: "2", title: "Cook", company: "Dup", location: "Portland, Oregon" }]).map((r) => r.copies)).toEqual([0]);
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Toronto, ON" }, { id: "2", title: "Cook", company: "Dup", location: "Toronto, Ontario, Canada" }]).map((r) => r.copies)).toEqual([0]);
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Munich, Germany" }, { id: "2", title: "Cook", company: "Dup", location: "München" }]).map((r) => r.copies)).toEqual([0]);
    expect(mergeCopies([{ id: "1", title: "Cook", company: "Dup", location: "Lisbon, Portugal" }, { id: "2", title: "Cook", company: "Dup", location: "Lisbon" }, { id: "3", title: "Cook", company: "Dup", location: "Braga, Portugal" }, { id: "4", title: "Cook", company: "Dup", location: "Braga" }]).map((r) => r.copies)).toEqual([1]);
  });
  it("related countries come from the same region, biggest first, only with a hub", async () => {
    const { relatedCountryCodes } = await import("./geo-hubs");
    const counts = [{ code: "ES", n: 900 }, { code: "PT", n: 5 }, { code: "SE", n: 50 }, { code: "NO", n: 70 }, { code: "DK", n: 0 }];
    expect(relatedCountryCodes("PT", counts)).toEqual(["ES"]);
    expect(relatedCountryCodes("FI", counts)).toEqual(["NO", "SE"]);
    expect(relatedCountryCodes("XX", counts)).toEqual([]);
    // QA B round 3: sub-regions.
    const more = [{ code: "BW", n: 900 }, { code: "GH", n: 40 }, { code: "NG", n: 300 }, { code: "AM", n: 12 }, { code: "GE", n: 9 }, { code: "AT", n: 500 }, { code: "CH", n: 800 }, { code: "DE", n: 9000 }];
    expect(relatedCountryCodes("SN", more)).toEqual(["NG", "GH"]);
    expect(relatedCountryCodes("AZ", more)).toEqual(["AM", "GE"]);
    expect(relatedCountryCodes("LI", more)).toEqual(["DE", "CH", "AT"]);
    expect(relatedCountryCodes("GE", more)).toEqual(["AM"]);
    const far = ["RU", "IR", "AF", "YE", "GY", "SR", "UA", "PK", "SA", "BR"].map((code, i) => ({ code, n: 100 - i }));
    for (const c of ["RU", "IR", "AF", "YE", "GY", "SR"]) expect(relatedCountryCodes(c, far).length, c).toBeGreaterThan(0);
  });
  it("the country intro names only the work modes present (QA B round 3)", async () => {
    const { geoHubCopy, modeList } = await import("./geo-hub-copy");
    expect(modeList("en", ["remote", "hybrid", "onsite"])).toBe("remote, hybrid and on-site");
    expect(modeList("pt", ["onsite", "remote"])).toBe("remoto e presencial");
    expect(modeList("fr", ["remote", "hybrid", "onsite"])).toBe("à distance, en hybride ou sur site");
    expect(modeList("de", [])).toBe("");
    expect(geoHubCopy("pt").countryAnswer("12", "PT", null, modeList("pt", ["onsite"]))).toContain("Em regime presencial; cada vaga leva");
    expect(geoHubCopy("pt").countryAnswer("12", "PT", null, modeList("pt", ["onsite"]))).not.toContain("híbrido");
    expect(geoHubCopy("en").countryAnswer("12", "PT", null, "")).toContain(". Each role links");
    expect(geoHubCopy("en").countryMeta("12", "PT", modeList("en", ["remote", "hybrid", "onsite"]))).toContain(": remote, hybrid and on-site roles from");
  });
  it("a city-state names itself once", async () => {
    const { sameName } = await import("./geo-hub-paths");
    expect(sameName("Singapura", "Singapura")).toBe(true);
    expect(sameName("Luxemburgo", "Luxemburgo")).toBe(true);
    expect(sameName("Lisboa", "Portugal")).toBe(false);
  });
});
