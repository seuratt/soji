import { describe, expect, it } from "vitest";
import { CV } from "./fixtures";
import { shownTerms, wordRoot, BLOCKED_MAX, DIFFERENT_MAX, MORE_CAP, capMore, cardFit, cardPrefs, countMore, explain, inferField, matchPercent, moreKind, type CardJob, type PoolJob } from "./score";



const job: CardJob = {
  title: "Accounting Expert",
  description: "Design grading criteria for accounting deliverables. Review reconciliations and accounting audit work. Accounting judgement, reconciliations, forecasting, forecasting models. Variance analysis, variance reports. Solving problems through process: problems, process, through, solving.",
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
    expect(gaps.find((g) => g.k === "words_missing")).toMatchObject({ words: expect.arrayContaining(["forecasting", "variance"]) });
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

describe("QA fixes", () => {
  const designer = "Ana Costa — Product Designer\nUX/UI designer for 6 years: Figma, design systems, prototypes, user research, wireframes.\n" +
    "Led the redesign of a banking app; ran usability tests; built a design system used by 4 product teams.\nLanguages: Portuguese, English.";
  const uk: CardJob = { title: "UX/UI Product Designer", description: "Product design for UK fintech. Figma, design systems, user research. Product design reviews, prototypes.", location: "United Kingdom", remote: true, categories: ["design-creative"], languages: [], officeCodes: [] };

  it("no country given and a role limited to some countries: names them, never 'does not say'", () => {
    for (const c of ["WW", ""]) {
      const fit = cardFit(uk, designer, c, cardPrefs(designer, c), inferField(designer));
      const gaps = explain(fit, c).gaps;
      expect(gaps).toContainEqual({ k: "country_list", codes: ["GB"] });
      expect(gaps.find((g) => g.k === "country_unknown")).toBeUndefined();
    }
    const none = cardFit({ ...uk, location: "" }, designer, "WW", cardPrefs(designer, "WW"), "");
    expect(explain(none, "WW").gaps.map((g) => g.k)).not.toContain("country_list");
  });

  it("another kind of work caps the % at 50", () => {
    const cv = "Line cook at a busy restaurant in Lisbon. Prepared meals, managed stock, cleaned the kitchen, trained new cooks, worked weekend shifts. ".repeat(3);
    const fit = cardFit({ ...uk, location: "Worldwide" }, cv, "PT", cardPrefs(cv, "PT"), "");
    if (fit.role.state === "different") expect(matchPercent(fit)).toBeLessThanOrEqual(DIFFERENT_MAX);
    expect(matchPercent({ ...fit, role: { state: "different" }, field: { state: "none" }, country: { state: "open" }, language: { state: "none", codes: [] }, terms: null })).toBe(DIFFERENT_MAX);
  });

  it("a CV not in English makes no claim about the kind of work", () => {
    const pt = "Tradutora freelance de inglês para português com 8 anos de experiência. Tradução de documentos técnicos e jurídicos para clientes em Portugal e no Brasil. " +
      "Revisão de textos, legendagem e localização de software. Formação em Línguas e Literaturas Modernas na Universidade de Lisboa. Línguas: português, inglês, espanhol.";
    const fit = cardFit({ ...uk, title: "Portuguese Translator", location: "Worldwide", categories: ["languages-translation"] }, pt, "PT", cardPrefs(pt, "PT"), inferField(pt));
    expect(fit.role.state).toBe("unclear");
    const { reasons, gaps } = explain(fit, "PT");
    expect([...reasons, ...gaps].map((x) => x.k)).not.toContain("role");
    expect([...reasons, ...gaps].map((x) => x.k)).not.toContain("role_different");
  });

  it("leaves the company's name out of the missing words", () => {
    const job = { ...uk, company: "Mercor", description: `${uk.description} Mercor connects experts. Mercor pays weekly. Join Mercor.` };
    const fit = cardFit(job, designer, "GB", cardPrefs(designer, "GB"), inferField(designer));
    expect(JSON.stringify(explain(fit, "GB"))).not.toMatch(/mercor/i);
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

describe("UX QA: display-only clean-up of reasons", () => {
  const prefs = cardPrefs(CV, "PT");
  const base = cardFit(job, CV, "PT", prefs, "finance_accounting");
  it("filler words never show in the missing or matching words", () => {
    const { reasons, gaps } = explain(base, "PT");
    const shown = [...reasons, ...gaps].flatMap((x) => ("words" in x ? x.words : []));
    for (const w of ["through", "problems", "solving", "process"]) expect(shown).not.toContain(w);
  });
  it("the missing-words line needs at least 2 meaningful words", () => {
    const one = { ...base, terms: { present: ["accounting"], missing: ["forecasting", "through", "process"] } };
    expect(explain(one, "PT").gaps.find((g) => g.k === "words_missing")).toBeUndefined();
    const two = { ...base, terms: { present: ["accounting"], missing: ["forecasting", "variance", "process"] } };
    expect(explain(two, "PT").gaps.find((g) => g.k === "words_missing")).toEqual({ k: "words_missing", words: ["forecasting", "variance"] });
  });
  it("a contradicting pair shows only its stronger line; the % is unchanged", () => {
    const diff = { ...base, field: { state: "ok" as const }, role: { state: "different" as const } };
    const e1 = explain(diff, "PT");
    expect(e1.reasons.map((r) => r.k)).not.toContain("field");
    expect(e1.gaps.map((g) => g.k)).toContain("role_different");
    const other = { ...base, field: { state: "other" as const }, role: { state: "close" as const } };
    const e2 = explain(other, "PT");
    expect(e2.reasons.map((r) => r.k)).not.toContain("role");
    expect(e2.gaps.map((g) => g.k)).toContain("field_other");
    const withField = { ...diff, field: { state: "ok" as const } };
    expect(matchPercent(withField)).toBe(matchPercent(diff));
  });
});

describe("QA round 3: words as the CV writes them", () => {
  it("roots meet across word forms", () => {
    expect(wordRoot("engineering")).toBe(wordRoot("Engineer"));
    expect(wordRoot("designer")).toBe(wordRoot("designed"));
    expect(wordRoot("controls")).toBe(wordRoot("control"));
  });
  it("shows the CV's own form, and never lists as missing a word whose root is in the CV", () => {
    const cv = "Senior Engineer. I designed infection control processes for hospital wards and audited sterilisation.";
    const t = shownTerms({ present: ["designer", "controls"], missing: ["engineering", "sterilisation", "pharmacy", "radiology"] }, cv);
    expect(t.present).toEqual(["designed", "control", "engineer", "sterilisation"]);
    expect(t.missing).toEqual(["pharmacy", "radiology"]);
  });
  it("seniority words are never shown", () => {
    const t = shownTerms({ present: [], missing: ["senior", "staff", "principal", "lead", "kubernetes", "terraform"] }, "Gardener.");
    expect(t.missing).toEqual(["kubernetes", "terraform"]);
  });
  it("another profession and another kind of work: only the first", () => {
    const prefs = cardPrefs(CV, "PT");
    const base = cardFit(job, CV, "PT", prefs, "finance_accounting");
    const both = { ...base, field: { state: "other" as const }, role: { state: "different" as const } };
    const keys = explain(both, "PT", CV).gaps.map((g) => g.k);
    expect(keys).toContain("field_other");
    expect(keys).not.toContain("role_different");
  });
});
