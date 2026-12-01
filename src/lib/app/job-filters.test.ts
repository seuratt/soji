import { describe, expect, it } from "vitest";
import { activeChips, addCounts, EMPTY_FILTERS, facetCounts, jobFacets, jobFiltersCount, jobLevel, matchesFilters, parseJobFilters, payOf, writeJobFilters, WORLDWIDE, type FilterRow, type JobFilters } from "./job-filters";
import { visaStatusFor, workRights } from "./visa-status";

const pt = workRights({ nationalities: ["PT"] });
const row = (o: Partial<Parameters<typeof jobFacets>[0]> & { title: string }): FilterRow => {
  const facets = jobFacets({ company: "Acme", countries: [], modes: ["remote"], kinds: ["fulltime"], ad: null, ...o });
  return { facets, visa: visaStatusFor({ countries: facets.countries, worldwide: facets.worldwide, ad: facets.ad }, pt) };
};
const ROWS: FilterRow[] = [
  row({ title: "Senior Product Designer", countries: ["PT"], city: "Lisbon", modes: ["hybrid"], salary: { min: 40000, max: 55000, period: "year", currency: "EUR" } }),
  row({ title: "Product Designer", countries: ["DE"], city: "Berlin", modes: ["onsite"], salary: { min: 60000, max: 70000, period: "year", currency: "EUR" } }),
  row({ title: "Junior Frontend Developer", countries: ["US"], modes: ["onsite"], ad: "yes", salary: { min: 90000, max: 120000, period: "year", currency: "USD" } }),
  row({ title: "Backend Engineer", countries: ["US"], modes: ["hybrid"], ad: "no" }),
  row({ title: "AI Trainer", countries: ["worldwide"], modes: ["remote"], kinds: ["hourly"], salary: { min: 20, max: 40, period: "hour", currency: "USD" } }),
  row({ title: "Head of Design", countries: ["GB"], modes: ["onsite"], kinds: ["contract"] }),
];
const f = (p: Partial<JobFilters>): JobFilters => ({ ...EMPTY_FILTERS, ...p });
const titles = (fl: JobFilters) => ROWS.filter((r) => matchesFilters(r, fl)).length;

describe("APP-553 · facets of a job", () => {
  it.each([
    ["Senior Product Designer", "senior"], ["Staff Software Engineer", "lead"], ["Head of Design", "director"], ["VP, Engineering", "director"],
    ["Design Intern", "intern"], ["Estagiário de Marketing", "intern"], ["Junior Analyst", "junior"], ["Lead Generation Specialist", null], ["Accountant", null],
  ])("level of %s", (t, want) => expect(jobLevel(t)).toBe(want));
  it("pay per year (year, month×12) and per hour; nonsense dropped", () => {
    expect(payOf({ min: 3000, max: 4000, period: "month", currency: "eur" })).toEqual({ cur: "EUR", year: 48000, hour: null });
    expect(payOf({ min: 20, max: null, period: "hour", currency: "USD" })).toEqual({ cur: "USD", year: null, hour: 20 });
    expect(payOf({ min: 145000, max: null, period: "hour", currency: "USD" })?.hour).toBeNull();
    expect(payOf({ min: null, max: null, period: "year", currency: "USD" })).toBeNull();
  });
  it("areas from APP-551 concepts; a product designer is not graphic design", () => {
    expect(ROWS[0].facets!.areas).toEqual(["product_design"]);
    expect(ROWS[2].facets!.areas).toContain("frontend");
  });
});

describe("APP-553 · filters match (OR within a group, AND across groups)", () => {
  it("country, worldwide token, mode, kind, level, area", () => {
    expect(titles(f({ countries: ["US"] }))).toBe(2);
    expect(titles(f({ countries: ["US", "PT"] }))).toBe(3);
    expect(titles(f({ countries: [WORLDWIDE] }))).toBe(1);
    expect(titles(f({ modes: ["hybrid"] }))).toBe(2);
    expect(titles(f({ kinds: ["hourly", "contract"] }))).toBe(2);
    expect(titles(f({ levels: ["none"] }))).toBe(3);
    expect(titles(f({ areas: ["product_design"], countries: ["DE"] }))).toBe(1);
  });
  it("salary: only with salary, minimum in the same currency and period", () => {
    expect(titles(f({ pay: true }))).toBe(4);
    expect(titles(f({ pay: true, min: 50000, cur: "EUR" }))).toBe(2);
    expect(titles(f({ pay: true, min: 100000, cur: "USD" }))).toBe(1);
    expect(titles(f({ pay: true, min: 30, cur: "USD", per: "hour" }))).toBe(1);
  });
  it("visa states for an EU citizen", () => {
    expect(titles(f({ visa: ["free"] }))).toBe(3); // PT, DE, worldwide
    expect(titles(f({ visa: ["sponsors"] }))).toBe(1);
    expect(titles(f({ visa: ["no"] }))).toBe(1);
    expect(titles(f({ visa: ["unknown"] }))).toBe(1); // GB
  });
});

describe("APP-553 · counts per option (other groups applied)", () => {
  it("each option counts with every other filter on, never its own group", () => {
    const c = facetCounts(ROWS, f({ modes: ["onsite"], countries: ["US"] }));
    expect(c.total).toBe(1);
    // Countries: with mode onsite applied, ignoring the country filter.
    expect(c.country).toEqual({ DE: 1, US: 1, GB: 1 });
    expect(c.countrySponsors).toEqual({ US: 1 });
    // Modes: with country US applied, ignoring the mode filter.
    expect(c.mode).toEqual({ remote: 0, hybrid: 1, onsite: 1 });
    expect(c.level.junior).toBe(1);
  });
  it("counts equal the rows shown when the option is chosen", () => {
    const base = f({ pay: true });
    const c = facetCounts(ROWS, base);
    for (const [k, n] of Object.entries(c.mode)) expect(titles({ ...base, modes: [k as "remote"] })).toBe(n);
    for (const [k, n] of Object.entries(c.visa)) expect(titles({ ...base, visa: [k as "free"] })).toBe(n);
    for (const [k, n] of Object.entries(c.country)) expect(titles({ ...base, countries: [k] })).toBe(n);
    // EUR per year (the defaults): PT 55k and DE 70k reach 50 000.
    expect(c.pay.min["50000"]).toBe(2);
    expect(titles({ ...base, min: 50000 })).toBe(2);
  });
  it("weighted rows (snapshot cells) and sums", () => {
    const one = facetCounts([{ ...ROWS[1], n: 10 }], EMPTY_FILTERS);
    expect(one.country.DE).toBe(10);
    expect(addCounts(one, one).country.DE).toBe(20);
  });
  it("city counts within the chosen country; country counts ignore the city", () => {
    const c = facetCounts(ROWS, f({ countries: ["PT"], city: "Lisbon" }));
    expect(c.city).toEqual({ Lisbon: 1 });
    expect(c.country.DE).toBe(1);
  });
});

describe("APP-553 · URL", () => {
  it("round-trips and drops defaults / unknown values", () => {
    const fl = f({ countries: ["PT", "DE"], city: "Lisbon", modes: ["hybrid"], kinds: ["fulltime"], areas: ["product_design"], sectors: ["health"], levels: ["senior", "none"], pay: true, min: 50000, cur: "EUR", visa: ["free", "sponsors"] });
    const s = writeJobFilters("view=all&job=x", fl);
    expect(s).toBe("view=all&job=x&country=PT,DE&city=Lisbon&mode=hybrid&kind=fulltime&area=product_design&sector=health&level=senior,none&min=50000&cur=EUR&visa=free,sponsors");
    expect(parseJobFilters(new URLSearchParams(s))).toEqual(fl);
    expect(parseJobFilters(new URLSearchParams("mode=boat&level=god&min=123&visa=maybe&country=xx1"))).toEqual(EMPTY_FILTERS);
    // QA M9: only real countries.
    expect(parseJobFilters(new URLSearchParams("country=XX,PT,QQ,WW")).countries).toEqual(["PT", "WW"]);
    expect(parseJobFilters(new URLSearchParams("city=Lisbon")).city).toBeNull();
    expect(writeJobFilters("q=a", EMPTY_FILTERS)).toBe("q=a");
  });
  it("count of groups and removable chips", () => {
    const fl = f({ countries: ["PT"], city: "Lisbon", visa: ["free"], pay: true });
    // QA M9: one per chip.
    expect(jobFiltersCount(fl)).toBe(4);
    expect(jobFiltersCount(f({ countries: ["PT", "ES"], modes: ["hybrid"] }))).toBe(3);
    const chips = activeChips(fl);
    expect(chips.map((c) => `${c.group}:${c.value}`)).toEqual(["country:PT", "city:Lisbon", "pay:any", "visa:free"]);
    // Removing the only country also removes its city.
    expect(chips[0].remove()).toMatchObject({ countries: [], city: null });
  });
});

describe("APP-553 fix round · visa support and the tag/filter property", () => {
  it("'Com apoio de visto' matches the ad's yes (and register rows), for any person", () => {
    const rows = ROWS.map((r) => ({ ...r, visa: null }));
    expect(rows.filter((r) => matchesFilters(r, f({ visa: ["support"] }))).length).toBe(1);
    expect(facetCounts(rows, EMPTY_FILTERS).visa.support).toBe(1);
  });
  it("property: every row shown with visa=X carries the tag X (B2)", () => {
    for (const st of ["free", "sponsors", "no", "unknown"] as const)
      for (const r of ROWS.filter((x) => matchesFilters(x, f({ visa: [st] })))) expect(r.visa?.state).toBe(st);
  });
  it("QA I10: a role open to many countries keeps them all", () => {
    const many = jobFacets({ title: "x", company: "y", countries: ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","BR"], modes: ["remote"], kinds: null, ad: null });
    expect(many.countries).toContain("BR");
  });
});
