import { describe, expect, it } from "vitest";
import { getPayCountry, MIN_N, openToCountry, PAY_COUNTRIES, payByCountry, type PayJob } from "./pay-index";
import { countryLabel, inCountry } from "./country-phrases";
import { groupOf } from "./sitemap-groups";

const job = (over: Partial<PayJob>): PayJob => ({
  company: "Mercor", location: "Worldwide", remote: true, salaryMin: 40, salaryMax: 60, salaryCurrency: "USD",
  referralUrl: `https://x/${Math.random()}`, categories: ["legal"], updatedAt: new Date("2026-11-20T00:00:00Z"), ...over,
});

describe("openToCountry", () => {
  it("worldwide, named, region and alias count; on-site and other countries do not", () => {
    expect(openToCountry(job({}), "PH")).toBe(true);
    expect(openToCountry(job({ location: "United States, Canada" }), "CA")).toBe(true);
    expect(openToCountry(job({ location: "United States, Canada" }), "IN")).toBe(false);
    expect(openToCountry(job({ location: "Europe" }), "PT")).toBe(true);
    expect(openToCountry(job({ location: "UK" }), "GB")).toBe(true);
    expect(openToCountry(job({ location: "London", remote: false }), "GB")).toBe(false);
  });
});

describe("payByCountry", () => {
  it("is indexable only with MIN_N priced roles and counts worldwide ones", () => {
    const few = payByCountry([job({}), job({ location: "India", salaryMin: null, salaryMax: null }), job({ location: "Brazil" })], "IN");
    expect(few).toMatchObject({ open: 2, worldwide: 1, indexable: false });
    expect(few.overall?.n).toBe(1);
    const many = payByCountry(Array.from({ length: MIN_N }, (_, i) => job({ salaryMin: 20 + i * 10, salaryMax: 30 + i * 10 })), "IN");
    expect(many.indexable).toBe(true);
    expect(many.overall?.median).toBe(45);
    expect(many.fields.map((f) => f.category.slug)).toEqual(["legal"]);
    expect(many.lastUpdated?.toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });
});

describe("pay countries", () => {
  it("has the 13 initial countries plus France with a phrase in every language", () => {
    expect(PAY_COUNTRIES.map((c) => c.slug)).toEqual(["india", "philippines", "united-kingdom", "united-states", "brazil", "portugal", "mexico", "nigeria", "kenya", "egypt", "south-africa", "malaysia", "canada", "france"]);
    expect(getPayCountry("narnia")).toBeUndefined();
    expect(inCountry("PH", "en")).toBe("in the Philippines");
    expect(inCountry("BR", "pt")).toBe("no Brasil");
    expect(inCountry("US", "fr")).toBe("aux États-Unis");
    expect(inCountry("PH", "de")).toBe("auf den Philippinen");
    expect(inCountry("IN", "hi")).toBe(`${countryLabel("IN", "hi")} में`);
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) for (const c of PAY_COUNTRIES) expect(inCountry(c.iso, l)).toBeTruthy();
  });
  it("pay pages have their own sitemap group per language", () => {
    expect(groupOf("https://hiring.sojistudio.com/pay/india")).toBe("pay-en");
    expect(groupOf("https://hiring.sojistudio.com/pt/pay/brazil")).toBe("pay-pt");
    expect(groupOf("https://hiring.sojistudio.com/jobs/pay/100")).toBe("lists-en");
  });
});
