import { describe, expect, it } from "vitest";
import { everyRoleShowsHourlyPay, hubFacts, hubIndexable } from "./hub-intro";

const job = (over: Partial<Parameters<typeof hubFacts>[0][number]> = {}) => ({
  company: "Mercor",
  location: "Worldwide",
  remote: true,
  salaryMin: 20 as number | null,
  salaryMax: 30 as number | null,
  salaryCurrency: "USD",
  referralUrl: `https://example.com/${Math.random()}`,
  categories: [] as string[],
  updatedAt: new Date("2026-11-20T10:00:00Z"),
  ...over,
});

describe("hub indexing rule (S6)", () => {
  it("indexes a hub from 3 open roles and keeps it out below that", () => {
    expect(hubIndexable(0)).toBe(false);
    expect(hubIndexable(2)).toBe(false);
    expect(hubIndexable(3)).toBe(true);
    expect(hubIndexable(40)).toBe(true);
  });
});

describe("'(Paid Hourly)' claim", () => {
  it("holds only when every listed role shows an hourly pay range", () => {
    expect(everyRoleShowsHourlyPay([job({ salaryMin: 18, salaryMax: 28 }), job({ salaryMin: 40, salaryMax: 60 })])).toBe(true);
    expect(everyRoleShowsHourlyPay([job({ salaryMin: 18, salaryMax: 28 }), job({ salaryMin: null, salaryMax: null })])).toBe(false);
    expect(everyRoleShowsHourlyPay([job({ salaryMin: 40, salaryMax: null })])).toBe(false);
    expect(everyRoleShowsHourlyPay([])).toBe(false);
  });

  it("needs USD and an hourly period (per-task pay does not count)", () => {
    expect(everyRoleShowsHourlyPay([job({ salaryMin: 18, salaryMax: 28, salaryCurrency: "EUR" })])).toBe(false);
    expect(everyRoleShowsHourlyPay([{ ...job({ salaryMin: 18, salaryMax: 28 }), meta: { payCadence: "per_task" } }])).toBe(false);
    expect(everyRoleShowsHourlyPay([{ ...job({ salaryMin: 18, salaryMax: 28 }), meta: { payCadence: "weekly" } }])).toBe(true);
  });
});

describe("hub facts", () => {
  it("counts roles, platforms, priced roles, median, worldwide roles and the newest update", () => {
    const f = hubFacts([
      job({ salaryMin: 20, salaryMax: 30 }), // mid 25
      job({ salaryMin: 40, salaryMax: 60, company: "Micro1", location: "United States, Canada" }), // mid 50
      job({ salaryMin: null, salaryMax: null, location: "United States", updatedAt: new Date("2026-11-25T08:00:00Z") }),
      job({ salaryMin: 10, salaryMax: null, location: "Brazil" }), // mid 10
    ]);
    expect(f.count).toBe(4);
    expect(f.companies).toEqual(["Mercor", "Micro1"]);
    expect(f.priced).toBe(3);
    expect(f.median).toBe(25);
    expect(f.lowest).toBe(10);
    expect(f.highest).toBe(60);
    expect(f.worldwide).toBe(1);
    expect(f.topCountries).toEqual(["United States", "Canada", "Brazil"]);
    expect(f.updatedAt?.toISOString()).toBe("2026-11-25T08:00:00.000Z");
  });

  it("reads country lists written with 'or' and ignores tokens that are not countries", () => {
    const f = hubFacts([
      job({ location: "United States, United Kingdom, or Australia" }),
      job({ location: "United States or Canada" }),
      job({ location: "Remote (US time zones)" }),
    ]);
    expect(f.topCountries).toEqual(["United States", "United Kingdom", "Australia"]);
  });

  it("counts as priced only hourly USD rates: per-task and non-USD pay are left out", () => {
    const f = hubFacts([
      job({ salaryMin: 20, salaryMax: 30 }),
      { ...job({ salaryMin: 5, salaryMax: 9 }), meta: { payCadence: "per_task" } },
      job({ salaryMin: 40, salaryMax: 60, salaryCurrency: "EUR" }),
    ]);
    expect(f.count).toBe(3);
    expect(f.priced).toBe(1);
    expect(f.median).toBe(25);
    expect(f.lowest).toBe(20);
  });

  it("has no median when no role shows hourly USD pay", () => {
    const f = hubFacts([job({ salaryMin: null, salaryMax: null }), job({ salaryCurrency: "EUR" })]);
    expect(f.priced).toBe(0);
    expect(f.median).toBeNull();
  });
});

/* ---------------- text generator (real messages, 7 languages) ---------------- */

import { createTranslator } from "next-intl";
import { hubFaq, hubIntro } from "./hub-intro";
import en from "../messages/en.json";
import pt from "../messages/pt.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import it_ from "../messages/it.json";
import hi from "../messages/hi.json";

const MESSAGES = { en, pt, es, fr, de, it: it_, hi } as const;
const tFor = (locale: keyof typeof MESSAGES) =>
  createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: "hubIntro" as never }) as unknown as (key: string, values?: Record<string, string | number>) => string;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const rich = hubFacts([
  job({ salaryMin: 20, salaryMax: 30 }),
  job({ salaryMin: 40, salaryMax: 60, company: "Micro1", location: "United States, Canada" }),
  job({ salaryMin: null, salaryMax: null, location: "United States", updatedAt: new Date("2026-11-25T08:00:00Z") }),
  job({ salaryMin: 10, salaryMax: null, location: "Brazil" }),
]);
const sparse = hubFacts([job({ salaryMin: null, salaryMax: null, location: "United States" })]);

describe("hub intro text", () => {
  it("states the real numbers in English", () => {
    const text = hubIntro(rich, tFor("en"), "en");
    expect(text).toContain("4 open roles");
    expect(text).toContain("2 platforms: Mercor and Micro1");
    expect(text).toContain("3 of them show hourly pay");
    expect(text).toContain("median listed rate is $25 per hour");
    expect(text).toContain("1 of them accepts applicants from any country");
    expect(text).toContain("United States, Canada, and Brazil");
    expect(text).toContain("November 25, 2026");
    expect(words(text)).toBeGreaterThanOrEqual(120);
    expect(words(text)).toBeLessThanOrEqual(200);
  });

  it("says plainly when no listing shows pay or names a country, and stays within length", () => {
    const text = hubIntro(sparse, tFor("en"), "en");
    expect(text).toContain("1 open role");
    expect(text).not.toContain("median");
    expect(text).toContain("None of these listings shows an hourly rate");
    expect(words(text)).toBeGreaterThanOrEqual(120);
    expect(words(text)).toBeLessThanOrEqual(200);
  });

  it("renders in every site language with localized country names and no missing keys", () => {
    for (const locale of ["pt", "es", "fr", "de", "it", "hi"] as const) {
      const text = hubIntro(rich, tFor(locale), locale);
      expect(text, locale).toContain("$25");
      expect(text, locale).not.toMatch(/hubIntro\.|\{|\}/);
    }
    expect(hubIntro(rich, tFor("pt"), "pt")).toContain("Estados Unidos");
    expect(hubIntro(rich, tFor("pt"), "pt")).toContain("Mercor e Micro1");
    expect(hubIntro(rich, tFor("de"), "de")).toContain("Mercor und Micro1");
    expect(hubIntro(rich, tFor("de"), "de")).toContain("Vereinigte Staaten");
  });
});

describe("hub FAQ", () => {
  it("asks only questions it can answer with real numbers", () => {
    const faq = hubFaq(rich, tFor("en"), "en");
    expect(faq.map((f) => f.q)).toEqual(["How much do these roles pay?", "Which countries can apply?", "How many roles are open right now?"]);
    expect(faq[0].a).toContain("$25");
    expect(faq[0].a).toContain("$10");
    expect(faq[0].a).toContain("$60");
    expect(faq[1].a).toContain("1 of the 4 roles");
  });

  it("uses the singular when only one role shows pay", () => {
    const one = hubFacts([job({ salaryMin: 150, salaryMax: 350 }), job({ salaryMin: null, salaryMax: null })]);
    expect(hubFaq(one, tFor("en"), "en")[0].a).toContain("across the 1 role that shows pay");
    expect(hubFaq(one, tFor("pt"), "pt")[0].a).toContain("na 1 vaga que mostra pagamento");
  });

  it("drops the pay question when no role shows pay", () => {
    const faq = hubFaq(sparse, tFor("en"), "en");
    expect(faq.map((f) => f.q)).toEqual(["Which countries can apply?", "How many roles are open right now?"]);
  });
});

/* ---------------- answer block (SEO-16) ---------------- */

import { hubAnswer, wordCount } from "./hub-intro";
import { CATEGORY_FORMS, hubSearchForm } from "./hub-search-forms";
import { COUNTRY_FACETS, countryName, LANGUAGE_FACETS, languageName } from "./job-facets";

/** Every searched form a hub can show in a language (both e9 variants in English). */
function topicsFor(locale: keyof typeof MESSAGES) {
  const variants = locale === "en" ? (["A", "B"] as const) : ([null] as const);
  return variants.flatMap((v) => [
    ...Object.keys(CATEGORY_FORMS).map((s) => hubSearchForm("category", s, locale, "", v)!),
    ...LANGUAGE_FACETS.map((f) => hubSearchForm("language", f.slug, locale, languageName(f.code, locale), v)!),
    ...COUNTRY_FACETS.map((f) => hubSearchForm("country", f.slug, locale, countryName(f.iso, locale), v)!),
  ]);
}

describe("hub answer block (SEO-16)", () => {
  it("writes the live numbers and the date", () => {
    const text = hubAnswer(rich, tFor("en"), "en", "AI training jobs for lawyers");
    expect(text).toBe(
      "AI training jobs for lawyers: on November 25, 2026, SOJI lists 4 open remote roles. The median listed pay is $25/h, from $10 to $60. 1 of them accepts applicants from any country. Each listing is checked daily; pay is what it shows, not guaranteed earnings. Applying through SOJI is free.",
    );
  });

  it("stays between 40 and 60 words for every hub topic, with and without pay, in all 7 languages", () => {
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      for (const topic of topicsFor(locale)) {
        for (const facts of [rich, sparse]) {
          const text = hubAnswer(facts, tFor(locale), locale, topic);
          const n = wordCount(text);
          expect(n, `${locale}: ${text}`).toBeGreaterThanOrEqual(40);
          expect(n, `${locale}: ${text}`).toBeLessThanOrEqual(60);
          expect(text, locale).not.toMatch(/hubIntro\.|\{|\}/);
        }
      }
    }
  });

  it("counts words, not punctuation", () => {
    expect(wordCount("Emplois IA : le 29 novembre 2026 — $25/h")).toBe(7);
  });
});

describe("Pay Index answer block (SEO-16)", () => {
  it("stays between 40 and 60 words in all 7 languages", () => {
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      const t = createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: "payIndex" as never }) as unknown as (key: string, values?: Record<string, string | number>) => string;
      const date = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric" }).format(new Date("2026-11-29T12:00:00Z"));
      const text = t("answer", { n: 412, low: "$40", high: "$90", median: "$60", top: "$120", date, min: 5 });
      expect(wordCount(text), `${locale}: ${text}`).toBeGreaterThanOrEqual(40);
      expect(wordCount(text), `${locale}: ${text}`).toBeLessThanOrEqual(60);
      expect(text).not.toMatch(/\{|\}/);
    }
  });
});
