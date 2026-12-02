import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { MIN_N, type PayStat } from "@/lib/pay-index";
import { getCategory, type JobCategory } from "@/lib/job-taxonomy";
import { payBar, payComparison, payContextText, hourlyRange } from "./pay-compare";
import { aiScope, codesScope, scopeNames, visitorVerdict } from "./apply-scope";
import { pickSimilar, sectionPath, type SimilarCandidate } from "./similar";
import { faqJsonLd, jobFaq, type JobFaqT } from "./job-faq";
import en from "../../messages/en.json";
import pt from "../../messages/pt.json";
import es from "../../messages/es.json";
import fr from "../../messages/fr.json";
import de from "../../messages/de.json";
import it_ from "../../messages/it.json";
import hi from "../../messages/hi.json";

const stat = (n: number, median = 50): PayStat => ({ n, median, p25: median - 10, p75: median + 10, top: median + 40, lowest: 10, highest: median + 60 });
const field = (slug: string, n: number, median = 50) => ({ category: getCategory(slug) as JobCategory, stat: stat(n, median) });
const role = (over: Partial<Parameters<typeof payComparison>[0]> = {}) => ({
  company: "Mercor",
  categories: ["healthcare-medicine"],
  salaryMin: 60 as number | null,
  salaryMax: 180 as number | null,
  salaryCurrency: "USD",
  ...over,
});

describe("pay against the market (SEO-10)", () => {
  it("compares with the job's field first", () => {
    const c = payComparison(role(), { fields: [field("healthcare-medicine", 42, 95)], platforms: [{ name: "Mercor", stat: stat(300) }] });
    expect(c).toMatchObject({ basis: "field", slug: "healthcare-medicine", low: 60, high: 180 });
    expect(c?.stat.n).toBe(42);
  });
  it("tries the job's fields in order, then the platform", () => {
    const fields = [field("legal", 10)];
    expect(payComparison(role({ categories: ["healthcare-medicine", "legal"] }), { fields, platforms: [] })).toMatchObject({ basis: "field", slug: "legal" });
    expect(payComparison(role({ categories: ["robotics"] }), { fields, platforms: [{ name: "Mercor", stat: stat(30) }] })).toMatchObject({ basis: "platform", name: "Mercor" });
  });
  it("matches the platform by the Pay Index platform name", () => {
    expect(payComparison(role({ company: "micro1 (Zara)", categories: [] }), { fields: [], platforms: [{ name: "Micro1", stat: stat(8) }] })).toMatchObject({ basis: "platform", name: "Micro1" });
  });
  it("needs at least MIN_N roles behind the median", () => {
    expect(payComparison(role(), { fields: [field("healthcare-medicine", MIN_N - 1)], platforms: [{ name: "Mercor", stat: stat(MIN_N - 1) }] })).toBeNull();
    expect(payComparison(role(), { fields: [field("healthcare-medicine", MIN_N)], platforms: [] })?.stat.n).toBe(MIN_N);
  });
  it("shows nothing without hourly USD pay on the role", () => {
    const index = { fields: [field("healthcare-medicine", 42)], platforms: [] };
    expect(payComparison(role({ salaryMin: null, salaryMax: null }), index)).toBeNull();
    expect(payComparison(role({ salaryCurrency: "EUR" }), index)).toBeNull();
    expect(payComparison(role({ meta: { payCadence: "per_task" } }), index)).toBeNull();
    expect(hourlyRange({ salaryMin: 40, salaryMax: null, salaryCurrency: "USD" })).toEqual({ low: 40, high: 40 });
  });
  it("keeps the bar inside 0–100 %", () => {
    const bar = payBar({ low: 60, high: 180, stat: stat(42, 95) });
    for (const v of [bar.market.left, bar.market.left + bar.market.width, bar.median, bar.role.left, bar.role.left + bar.role.width]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(bar.scale % 25).toBe(0);
  });
  it("writes the example sentence of the spec", () => {
    const t = createTranslator({ locale: "en", messages: en as never, namespace: "jobExtras" as never }) as unknown as JobFaqT;
    const c = payComparison(role(), { fields: [field("healthcare-medicine", 42, 95)], platforms: [] })!;
    expect(payContextText(c, t, "Healthcare & Medicine", "29 November 2026")).toBe("The median for Healthcare & Medicine roles on SOJI is $95/h (n=42, 29 November 2026).");
  });
});

describe("who can apply (SEO-11)", () => {
  it("reads AI job locations", () => {
    expect(aiScope({ location: "Worldwide", remote: true })).toEqual({ kind: "worldwide" });
    expect(aiScope({ location: "", remote: true })).toEqual({ kind: "unknown" });
    expect(aiScope({ location: "United States, Canada", remote: true })).toEqual({ kind: "list", codes: ["US", "CA"] });
    const europe = aiScope({ location: "Europe", remote: true });
    expect(europe.kind === "list" && europe.codes.includes("PT")).toBe(true);
    expect(aiScope({ location: "Austin, TX, United States", remote: false })).toEqual({ kind: "list", codes: ["US"] });
  });
  it("reads Tech & Worldwide country codes", () => {
    expect(codesScope(["worldwide"])).toEqual({ kind: "worldwide" });
    expect(codesScope(["pt", "BR"])).toEqual({ kind: "list", codes: ["PT", "BR"] });
    expect(codesScope([])).toEqual({ kind: "unknown" });
    expect(codesScope(null)).toEqual({ kind: "unknown" });
  });
  it("answers yes/no for the visitor's country, nothing when unknown", () => {
    expect(visitorVerdict({ kind: "worldwide" }, "PT")).toBe("yes");
    expect(visitorVerdict({ kind: "list", codes: ["US"] }, "PT")).toBe("no");
    expect(visitorVerdict({ kind: "list", codes: ["US"] }, "us")).toBe("yes");
    expect(visitorVerdict({ kind: "unknown" }, "PT")).toBeNull();
    expect(visitorVerdict({ kind: "worldwide" }, "XX")).toBeNull();
    expect(visitorVerdict({ kind: "worldwide" }, null)).toBeNull();
  });
  it("names countries in the page language", () => {
    expect(scopeNames(["DE"], "pt")).toEqual(["Alemanha"]);
    expect(scopeNames(["DE"], "es")).toEqual(["Alemania"]);
  });
});

describe("similar roles open to the visitor's country (SEO-11)", () => {
  const c = (section: SimilarCandidate["section"], slug: string, areas: string[], scope: SimilarCandidate["scope"]): SimilarCandidate => ({ section, slug, title: slug, company: "X", areas, scope });
  const ww = { kind: "worldwide" } as const;
  const us: SimilarCandidate["scope"] = { kind: "list", codes: ["US"] };

  it("never lists the role itself and respects the country", () => {
    const list = [c("ai", "self", ["legal"], ww), c("ai", "us-only", ["legal"], us), c("ai", "ok", ["legal"], ww)];
    expect(pickSimilar(list, { section: "ai", slug: "self", areas: ["legal"], aiFields: ["legal"], country: "PT" }).map((x) => x.slug)).toEqual(["ok"]);
  });
  it("puts the page's own section first, then AI jobs, at most four", () => {
    const list = [
      c("ai", "ai-1", ["software-engineering"], ww),
      c("tech", "t-1", ["engineering"], ww),
      c("tech", "t-other-area", ["sales"], ww),
      c("ai", "ai-2", ["software-engineering"], ww),
      c("tech", "t-2", ["engineering"], { kind: "list", codes: ["PT"] }),
      c("ai", "ai-3", ["robotics"], ww),
      c("ai", "ai-4", ["legal"], ww),
    ];
    const out = pickSimilar(list, { section: "tech", slug: "self", areas: ["engineering"], aiFields: ["software-engineering", "robotics"], country: "PT" });
    expect(out.map((x) => x.slug)).toEqual(["t-1", "t-2", "ai-1", "ai-2"]);
  });
  it("shows no AI pass for an area without AI fields", () => {
    const list = [c("ai", "ai-1", ["legal"], ww)];
    expect(pickSimilar(list, { section: "world", slug: "self", areas: ["other"], aiFields: [], country: "PT" })).toEqual([]);
  });
  it("builds the public path of each section", () => {
    expect(sectionPath("ai", "a")).toBe("/jobs/a");
    expect(sectionPath("tech", "b")).toBe("/jobs/tech-startups/b");
    expect(sectionPath("world", "c")).toBe("/jobs/worldwide/c");
  });
});

const MESSAGES = { en, pt, es, fr, de, it: it_, hi } as const;
const tFor = (locale: keyof typeof MESSAGES) => createTranslator({ locale, messages: MESSAGES[locale] as never, namespace: "jobExtras" as never }) as unknown as JobFaqT;

describe("job FAQ (SEO-13)", () => {
  const base = { title: "Registered Nurse", company: "Micro1", pay: "$40 – $60/h", scope: { kind: "worldwide" } as const, places: [], checked: "29 November 2026", apply: { kind: "ai" } as const };

  it("asks three questions when every answer exists", () => {
    const items = jobFaq(base, tFor("en"));
    expect(items.map((i) => i.q)).toEqual(["How much does this Registered Nurse role pay?", "Can I apply from any country?", "How do I apply?"]);
    expect(items[0].a).toBe("The listing shows $40 – $60/h.");
  });
  it("adds the field median to the pay answer when the pay block shows it", () => {
    expect(jobFaq({ ...base, payContext: "The median is $50/h." }, tFor("en"))[0].a).toBe("The listing shows $40 – $60/h. The median is $50/h.");
  });
  it("leaves out the pay and country questions without data", () => {
    const items = jobFaq({ ...base, pay: null, scope: { kind: "unknown" } }, tFor("en"));
    expect(items.map((i) => i.q)).toEqual(["How do I apply?"]);
  });
  it("lists countries for a limited role and explains the careers-site route", () => {
    const items = jobFaq({ ...base, pay: null, scope: { kind: "list", codes: ["PT", "ES"] }, places: ["Portugal", "Spain"], apply: { kind: "careers", ats: "Greenhouse" } }, tFor("en"), (i) => i.join(" and "));
    expect(items[0]).toEqual({ q: "Which countries can apply to this role?", a: "It is open to applicants in: Portugal and Spain (checked 29 November 2026)." });
    expect(items[1].a).toContain("Micro1's careers site (Greenhouse)");
  });
  it("resolves every key in the 7 languages (no missing message, no raw placeholder)", () => {
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      const t = tFor(locale);
      const all = [
        ...jobFaq(base, t),
        ...jobFaq({ ...base, scope: { kind: "list", codes: ["PT"] }, places: ["Portugal"], apply: { kind: "careers", ats: "Lever" } }, t),
      ];
      for (const f of all) expect(`${f.q} ${f.a}`).not.toMatch(/[{}]|jobExtras\./);
    }
  });
  it("gives FAQPage JSON-LD with the same strings as the page", () => {
    const items = jobFaq(base, tFor("es"));
    const ld = faqJsonLd(items)!;
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(items.map((i) => [i.q, i.a]));
    expect(faqJsonLd([])).toBeNull();
  });
});

describe("apply scope with 'or' lists (QA D2 F-1, the 4 real local cases)", () => {
  it("every listed country can apply", () => {
    const legal = aiScope({ location: "United States, United Kingdom, or Canada", remote: true });
    expect(legal).toEqual({ kind: "list", codes: ["US", "GB", "CA"] });
    expect(visitorVerdict(legal, "CA")).toBe("yes");
    const psych = aiScope({ location: "United States, United Kingdom, Europe, or Australia", remote: true });
    expect(visitorVerdict(psych, "AU")).toBe("yes");
    expect(visitorVerdict(psych, "PT")).toBe("yes");
    for (const loc of ["United States or Canada", "United States or Canada"]) {
      const s = aiScope({ location: loc, remote: true });
      expect(s).toEqual({ kind: "list", codes: ["US", "CA"] });
      expect(visitorVerdict(s, "US")).toBe("yes");
      expect(visitorVerdict(s, "BR")).toBe("no");
    }
    expect(scopeNames(["US", "GB", "CA"], "en")).toEqual(["United States", "United Kingdom", "Canada"]);
  });
  it("on-site lines keep only the country parts", () => {
    expect(aiScope({ location: "Austin, TX, United States", remote: false })).toEqual({ kind: "list", codes: ["US"] });
  });
});
