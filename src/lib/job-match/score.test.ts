import { describe, expect, it } from "vitest";
import { CV } from "./fixtures";
import { BLOCKED_MAX, MORE_CAP, capMore, cardFit, cardPrefs, countMore, explain, inferField, matchPercent, moreKind, type CardJob, type PoolJob } from "./score";



const job: CardJob = {
  title: "Accounting Expert",
  description: "Design grading criteria for accounting deliverables. Review reconciliations and accounting audit work. Accounting judgement, reconciliations, forecasting, forecasting models.",
  location: "Worldwide",
  remote: true,
  categories: ["finance-accounting"],
  languages: [],
  officeCodes: [],
};

describe("cardPrefs / inferField", () => {
  it("reads roles, languages and the field from the CV, and the one picked country", () => {
    const p = cardPrefs(CV, "PT");
    expect(p.goal).toBe("both");
    expect(p.countries).toEqual(["PT"]);
    expect(p.languages).toEqual(expect.arrayContaining(["en", "pt", "es"]));
    expect(p.englishLevel).toBe("good");
    expect(inferField(CV)).toBe("finance_accounting");
  });
  it("an unknown country means anywhere; a CV with no clear field gives none", () => {
    expect(cardPrefs(CV, "").countries).toEqual(["WW"]);
    expect(cardPrefs(CV, "ZZ").countries).toEqual(["WW"]);
    expect(inferField("I like long walks and cooking for my friends on Sundays.")).toBe("");
  });
});

describe("matchPercent / explain", () => {
  const prefs = cardPrefs(CV, "PT");
  it("a worldwide role in the person's field scores high, with reasons and the missing words", () => {
    const fit = cardFit(job, CV, "PT", prefs, "finance_accounting");
    expect(fit.worldwide).toBe(true);
    const pct = matchPercent(fit);
    expect(pct).toBeGreaterThanOrEqual(60);
    expect(pct).toBeLessThanOrEqual(100);
    const { reasons, gaps } = explain(fit, "PT");
    expect(reasons.length).toBeLessThanOrEqual(3);
    expect(reasons[0]).toEqual({ k: "worldwide" });
    expect(reasons.map((r) => r.k)).toContain("field");
    expect(gaps.find((g) => g.k === "words_missing")).toMatchObject({ words: expect.arrayContaining(["forecasting"]) });
  });
  it("a role that lists other countries is capped and says why", () => {
    const fit = cardFit({ ...job, location: "United States" }, CV, "PT", prefs, "finance_accounting");
    expect(matchPercent(fit)).toBeLessThanOrEqual(BLOCKED_MAX);
    expect(explain(fit, "PT").gaps[0]).toEqual({ k: "country_closed", c: "PT" });
  });
  it("a role that lists the person's country names it", () => {
    const fit = cardFit({ ...job, location: "United States, Portugal" }, CV, "PT", prefs, "finance_accounting");
    expect(explain(fit, "PT").reasons[0]).toEqual({ k: "country", c: "PT" });
  });
  it("hybrid/on-site: the office country decides, not an eligibility list", () => {
    const office = { ...job, remote: false, location: "Lisbon", officeCodes: ["PT"] };
    expect(explain(cardFit(office, CV, "PT", prefs, "finance_accounting"), "PT").reasons[0]).toEqual({ k: "office_here", codes: ["PT"] });
    const abroad = cardFit({ ...office, location: "Berlin", officeCodes: ["DE"] }, CV, "PT", prefs, "finance_accounting");
    expect(matchPercent(abroad)).toBeLessThanOrEqual(BLOCKED_MAX);
    expect(explain(abroad, "PT").gaps[0]).toEqual({ k: "office_abroad", codes: ["DE"] });
  });
  it("never invents reasons: a CV unrelated to the role gets few or none", () => {
    const cv = "Line cook at a busy restaurant. Prepared meals, managed stock, cleaned the kitchen, trained new cooks. ".repeat(4);
    const fit = cardFit({ ...job, location: "United States" }, cv, "PT", cardPrefs(cv, "PT"), "");
    const { reasons } = explain(fit, "PT");
    expect(reasons.find((r) => r.k === "field" || r.k === "role")).toBeUndefined();
    expect(matchPercent(fit)).toBeLessThanOrEqual(BLOCKED_MAX);
  });
});

describe("X more jobs", () => {
  it("caps at 50 and shows 50+ above it; null stays unknown", () => {
    expect(capMore(12)).toEqual({ n: 12, capped: false });
    expect(capMore(MORE_CAP)).toEqual({ n: 50, capped: false });
    expect(capMore(51)).toEqual({ n: 50, capped: true });
    expect(capMore(null)).toBeNull();
    expect(capMore(Number.NaN)).toBeNull();
    expect(capMore(-1)).toBeNull();
    expect(moreKind(capMore(0))).toBe("none");
    expect(moreKind(capMore(7))).toBe("count");
    expect(moreKind(capMore(500))).toBe("capped");
    expect(moreKind(null)).toBe("unknown");
  });

  const poolJob = (i: number, over: Partial<PoolJob> = {}): PoolJob => ({
    key: `ai:acc-${i}`,
    id: String(i),
    company: "Mercor",
    location: "Worldwide",
    remote: true,
    contractType: "CONTRACT",
    salaryMin: null,
    salaryMax: null,
    categories: ["finance-accounting"],
    languages: [],
    translation: { title: "Accounting Expert" },
    enTitle: "Accounting Expert",
    ...over,
  });

  it("counts matches with the Pro rules, leaves this role out and stops after the cap", () => {
    const prefs = cardPrefs(CV, "PT");
    const pool = [poolJob(0), poolJob(1), poolJob(2), poolJob(3, { categories: ["legal"], enTitle: "Legal Expert", translation: { title: "Legal Expert" } }), poolJob(4, { location: "United States" })];
    expect(countMore(pool, prefs, "finance_accounting", CV, "ai:acc-0")).toBe(2);
    const big = Array.from({ length: 500 }, (_, i) => poolJob(i));
    expect(countMore(big, prefs, "finance_accounting", CV, "none")).toBe(MORE_CAP + 1);
  });
});
