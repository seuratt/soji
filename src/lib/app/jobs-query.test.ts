import { describe, expect, it } from "vitest";
import { applyJobsQuery, defaultJobsView, foldSearch, jobsFilterCount, jobsViews, parseJobsQuery, writeJobsQuery, type JobsQuery, type JobsQueryRow } from "./jobs-query";

const PRO = { scored: true, forYou: true };
const PRO_NO_PROFILE = { scored: true, forYou: false };
const FREE = { scored: false, forYou: false };
const sp = (s: string) => new URLSearchParams(s);

describe("jobsViews (APP-516)", () => {
  it("paid with picks: Para ti first; without profile: Todas first; free: Todas · Guardadas", () => {
    expect(jobsViews(PRO)).toEqual(["foryou", "all", "saved", "prepared"]);
    expect(jobsViews(PRO_NO_PROFILE)).toEqual(["all", "saved", "prepared"]);
    expect(jobsViews(FREE)).toEqual(["all", "saved"]);
    expect(defaultJobsView(PRO)).toBe("foryou");
    expect(defaultJobsView(FREE)).toBe("all");
  });
});

describe("parseJobsQuery (APP-516)", () => {
  it("empty URL = default view, no search, no filters", () => {
    expect(parseJobsQuery(sp(""), PRO)).toEqual({ view: "foryou", q: "", can: false, fresh: false, origin: null });
  });

  it("reads view, q and f", () => {
    expect(parseJobsQuery(sp("view=saved&q=%20QA%20%20Mercor%20&f=can,new,tech"), PRO)).toEqual({ view: "saved", q: "QA Mercor", can: true, fresh: true, origin: "tech" });
  });

  it("a view the plan does not have falls back to the default", () => {
    expect(parseJobsQuery(sp("view=prepared"), FREE).view).toBe("all");
    expect(parseJobsQuery(sp("view=foryou"), PRO_NO_PROFILE).view).toBe("all");
    expect(parseJobsQuery(sp("view=nope"), PRO).view).toBe("foryou");
  });

  it("free plan never gets 'can' (needs eligibility)", () => {
    expect(parseJobsQuery(sp("f=can,new"), FREE)).toMatchObject({ can: false, fresh: true });
  });

  it("origin is one choice: both or none = every origin; unknown filters are dropped", () => {
    expect(parseJobsQuery(sp("f=soji"), PRO).origin).toBe("soji");
    expect(parseJobsQuery(sp("f=soji,tech"), PRO).origin).toBeNull();
    expect(parseJobsQuery(sp("f=evil,%3Cscript%3E"), PRO)).toMatchObject({ can: false, fresh: false, origin: null });
  });

  it("caps the search at 80 characters", () => {
    expect(parseJobsQuery(sp(`q=${"a".repeat(200)}`), PRO).q).toHaveLength(80);
  });
});

describe("writeJobsQuery (APP-516)", () => {
  const q = (over: Partial<JobsQuery>): JobsQuery => ({ view: "foryou", q: "", can: false, fresh: false, origin: null, ...over });

  it("defaults leave a clean URL and other params stay (job, v2ready)", () => {
    expect(writeJobsQuery("v2ready=jobs&job=abc", q({}), PRO)).toBe("v2ready=jobs&job=abc");
    expect(writeJobsQuery("view=all&q=x&f=new", q({}), PRO)).toBe("");
  });

  it("writes view, q and f with readable commas, and round-trips", () => {
    const query = q({ view: "all", q: "qa lead", can: true, fresh: true, origin: "tech" });
    const out = writeJobsQuery("", query, PRO);
    expect(out).toBe("view=all&q=qa+lead&f=can,new,tech");
    expect(parseJobsQuery(sp(out), PRO)).toEqual(query);
  });

  it("free: 'can' is never written; 'all' is the default and not written", () => {
    expect(writeJobsQuery("", q({ view: "all", can: true }), FREE)).toBe("");
  });

  it("counts filters, not the search", () => {
    expect(jobsFilterCount(q({ q: "x" }), PRO)).toBe(0);
    expect(jobsFilterCount(q({ can: true, fresh: true, origin: "soji" }), PRO)).toBe(3);
    expect(jobsFilterCount(q({ can: true }), FREE)).toBe(0);
  });
});

describe("applyJobsQuery (APP-516)", () => {
  const now = new Date("2026-11-26T12:00:00Z");
  const row = (slug: string, over: Partial<JobsQueryRow> = {}): JobsQueryRow => ({
    slug,
    title: `Role ${slug}`,
    company: "Mercor",
    createdAt: "2026-11-25T12:00:00Z",
    source: "soji",
    status: null,
    matched: false,
    score: null,
    elig: { status: "ok" },
    ...over,
  });
  const jobs = [
    row("a", { matched: true, score: 90 }),
    row("b", { status: "SAVED", createdAt: "2026-10-01T00:00:00Z", elig: { status: "no" } }),
    row("c", { source: "tech", company: "Supabase", title: "Avaliação de código" }),
    row("d", { matched: true, score: 80, elig: { status: "no" } }),
  ];
  const base: JobsQuery = { view: "all", q: "", can: false, fresh: false, origin: null };

  it("views: for you = picks without 'no'; saved = SAVED; prepared = has a preparation", () => {
    expect(applyJobsQuery(jobs, { ...base, view: "foryou" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a"]);
    expect(applyJobsQuery(jobs, { ...base, view: "saved" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["b"]);
    expect(applyJobsQuery(jobs, { ...base, view: "prepared" }, { now, prepared: { c: "READY" } }).rows.map((j) => j.slug)).toEqual(["c"]);
  });

  it("search folds accents and case, on title and company", () => {
    expect(applyJobsQuery(jobs, { ...base, q: "AVALIACAO" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
    expect(applyJobsQuery(jobs, { ...base, q: "supa" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
    expect(foldSearch("Ação")).toBe("acao");
  });

  it("filters: can hides 'no'; new = last 7 days; origin", () => {
    expect(applyJobsQuery(jobs, { ...base, can: true }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a", "c"]);
    expect(applyJobsQuery(jobs, { ...base, fresh: true }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a", "c", "d"]);
    expect(applyJobsQuery(jobs, { ...base, origin: "tech" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
  });

  it("inView tells the view's empty state apart from 'no results'", () => {
    const r = applyJobsQuery(jobs, { ...base, view: "saved", q: "zzz" }, { now, prepared: {} });
    expect(r.inView).toHaveLength(1);
    expect(r.rows).toHaveLength(0);
  });
});

describe("applyJobsQuery · wizard eligibility (APP-546 B)", () => {
  const row = (slug: string, fit: JobsQueryRow["fit"]): JobsQueryRow => ({
    slug, title: `Role ${slug}`, company: "Mercor", createdAt: "2026-11-25T12:00:00Z", source: "tech", status: null, matched: true, score: 80, elig: { status: "ok" }, fit,
  });
  const jobs = [row("ok", null), row("note", { eligible: true, reasons: [{ blocking: false }] }), row("out", { eligible: false, reasons: [{ blocking: true }] })];
  const q: JobsQuery = { view: "all", q: "", can: false, fresh: false, origin: null };
  it("keeps ruled-out roles in Todas and hides them with 'Só as que posso' (notes stay)", () => {
    expect(applyJobsQuery(jobs, q, { now: new Date("2026-11-26T12:00:00Z"), prepared: {} }).rows.map((r) => r.slug)).toContain("out");
    expect(applyJobsQuery(jobs, { ...q, can: true }, { now: new Date("2026-11-26T12:00:00Z"), prepared: {} }).rows.map((r) => r.slug)).toEqual(["ok", "note"]);
  });
});
