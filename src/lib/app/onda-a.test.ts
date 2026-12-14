import { describe, expect, it } from "vitest";
import { freeAlertAllowed, improveList, matchLevel, ondaAOn, ondaQueryFromPath, quickStart, teaserForYou, teaserRows, teaserSplit, lockedStrongSlugs } from "./onda-a";
import { applyJobsQuery, hasForYou, jobsViews, parseJobsQuery } from "./jobs-query";
import { ONDA_A_COPY } from "./copy-onda-a";

const settings = (ondaA: "off" | "preview" | "on", list: string[] = []) => ({ ondaA, ondaAPreview: list });

describe("ondaAOn", () => {
  it("is off by default and on for everyone when on", () => {
    expect(ondaAOn(settings("off"), { email: "a@x.com" }, { env: "production" })).toBe(false);
    expect(ondaAOn(settings("on"), { email: "a@x.com" }, { env: "production" })).toBe(true);
  });
  it("preview: only the listed e-mails (case-insensitive)", () => {
    expect(ondaAOn(settings("preview", ["a@x.com"]), { email: " A@X.com " }, { env: "production" })).toBe(true);
    expect(ondaAOn(settings("preview", ["a@x.com"]), { email: "b@x.com" }, { env: "production" })).toBe(false);
    expect(ondaAOn(settings("preview", ["a@x.com"]), null, { env: "production" })).toBe(false);
  });
  it("?onda= overrides only in development", () => {
    expect(ondaAOn(settings("off"), { email: "a@x.com" }, { env: "development", query: "on" })).toBe(true);
    expect(ondaAOn(settings("off"), { email: "a@x.com" }, { env: "production", query: "on" })).toBe(false);
    expect(ondaQueryFromPath("/app/jobs?onda=on&x=1")).toBe("on");
    expect(ondaQueryFromPath("/app/jobs")).toBeNull();
  });
});

describe("matchLevel", () => {
  it("uses the FitScore bands: ≥85 strong, 70–84 good, below weak", () => {
    expect(matchLevel(92)).toBe("strong");
    expect(matchLevel(85)).toBe("strong");
    expect(matchLevel(84)).toBe("good");
    expect(matchLevel(70)).toBe("good");
    expect(matchLevel(69)).toBe("weak");
    expect(matchLevel(null)).toBeNull();
    expect(matchLevel(Number.NaN)).toBeNull();
  });
});

type R = { slug: string; title: string; company: string; createdAt: string; status: string | null; matched: boolean; score: number | null; elig: { status: string } | null; fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null; why?: string[]; reason?: unknown; level?: "strong" | "good" | "weak" | null; teaserRank?: number; source?: string };
const row = (slug: string, score: number | null, extra: Partial<R> = {}): R => ({ slug, title: slug, company: "Co", createdAt: "2026-12-10T00:00:00Z", status: null, matched: score != null, score, elig: score != null ? { status: "ok" } : null, why: ["x"], reason: { a: 1 }, ...extra });

describe("teaserRows (honest lock)", () => {
  const rows = [row("low", 60), row("top", 91), row("mid", 77), row("none", null), row("ruledOut", 95, { elig: { status: "no" } }), row("notEligible", 88, { fit: { eligible: false, reasons: [] } })];
  const out = teaserRows(rows);
  it("never sends a score, an eligibility verdict or reasons", () => {
    for (const j of out) {
      expect(j.score).toBeNull();
      expect(j.elig).toBeNull();
      expect(j.fit).toBeNull();
      expect("why" in j).toBe(false);
      expect("reason" in j).toBe(false);
    }
  });
  it("keeps the level and the paid order of fits only", () => {
    const by = Object.fromEntries(out.map((j) => [j.slug, j]));
    expect(by.top.level).toBe("strong");
    expect(by.mid.level).toBe("good");
    expect(by.low.level).toBe("weak");
    expect(by.none.matched).toBe(false);
    expect(by.ruledOut.matched).toBe(false);
    expect(by.ruledOut.level).toBeNull();
    expect(by.notEligible.matched).toBe(false);
    expect(teaserForYou(out).map((j) => j.slug)).toEqual(["top", "mid", "low"]);
  });
  it("Para ti exists for the free plan with levels and keeps the paid order", () => {
    const ctx = { scored: false, teaser: true, forYou: hasForYou(out as never[], false, false, true) };
    expect(ctx.forYou).toBe(true);
    expect(jobsViews(ctx)).toEqual(["foryou", "all", "ai", "remote", "saved"]);
    const q = parseJobsQuery(new URLSearchParams(), ctx);
    expect(q.view).toBe("foryou");
    const r = applyJobsQuery(out as never[], q, { now: new Date("2026-12-13"), prepared: {} });
    expect((r.rows as R[]).map((j) => j.slug).sort()).toEqual(["low", "mid", "top"]);
  });
  it("without the switch the free views do not change", () => {
    expect(jobsViews({ scored: false, forYou: false })).toEqual(["all", "ai", "remote", "saved"]);
    expect(hasForYou(out as never[], false, true)).toBe(false);
  });
});

describe("quickStart", () => {
  it("resumes at the first unfinished step and never jumps ahead", () => {
    expect(quickStart(null, { cv: false, basics: false })).toBe("cv");
    expect(quickStart(null, { cv: true, basics: false })).toBe("basics");
    expect(quickStart(null, { cv: true, basics: true })).toBe("match");
    expect(quickStart("step=match", { cv: false, basics: false })).toBe("cv");
    expect(quickStart("step=cv", { cv: true, basics: true })).toBe("cv");
    expect(quickStart("step=workAuth", { cv: true, basics: false })).toBe("basics");
  });
});

describe("improveList", () => {
  it("marks what is answered", () => {
    const l = improveList({ languages: [{ code: "en" }], skills: 3, seniority: null, minPay: {} });
    expect(l.find((x) => x.id === "languages")?.done).toBe(true);
    expect(l.find((x) => x.id === "skills")?.done).toBe(true);
    expect(l.find((x) => x.id === "seniority")?.done).toBe(false);
    expect(l.find((x) => x.id === "pay")?.done).toBe(false);
    expect(l).toHaveLength(8);
  });
});

describe("free alerts", () => {
  it("weekly or off only", () => {
    expect(freeAlertAllowed("WEEKLY")).toBe(true);
    expect(freeAlertAllowed("OFF")).toBe(true);
    expect(freeAlertAllowed("DAILY")).toBe(false);
  });
});

describe("copy", () => {
  it("has the same keys in en, pt and es", () => {
    const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]);
    const en = keys(ONDA_A_COPY.en).sort();
    expect(keys(ONDA_A_COPY.pt).sort()).toEqual(en);
    expect(keys(ONDA_A_COPY.es).sort()).toEqual(en);
  });
});

describe("strong-match cut (Pedro 14/12)", () => {
  const row = (slug: string, score: number) => ({ slug, matched: true, score, elig: { status: "ok" }, fit: null } as unknown as Parameters<typeof teaserSplit>[0][number]);
  it("4+ strong fits: only the best 2 keep their place, the rest are counted and unmarked", () => {
    const rows = [row("a", 95), row("b", 93), row("c", 90), row("d", 88), row("e", 72)];
    const { rows: out, lockedStrong } = teaserSplit(rows);
    expect(lockedStrong).toBe(2);
    const by = Object.fromEntries(out.map((j) => [j.slug, j]));
    expect(by.a.matched && by.b.matched).toBe(true);
    for (const s of ["c", "d"]) {
      expect(by[s].matched).toBe(false);
      expect(by[s].level).toBeNull();
      expect("teaserRank" in by[s]).toBe(false);
      expect(by[s].score).toBeNull();
    }
    expect(by.e.matched).toBe(true);
  });
  it("3 strong fits: nothing locked", () => {
    expect(teaserSplit([row("a", 95), row("b", 93), row("c", 90)]).lockedStrong).toBe(0);
  });
});

describe("lockedStrongSlugs (step 3, Hoje, Para ti)", () => {
  it("hides strong fits past the best 2 only from 4 strong on", () => {
    const r = (slug: string, score: number) => ({ slug, score });
    expect([...lockedStrongSlugs([r("a", 95), r("b", 93), r("c", 90), r("d", 88), r("e", 60)])]).toEqual(["c", "d"]);
    expect(lockedStrongSlugs([r("a", 95), r("b", 93), r("c", 90)]).size).toBe(0);
  });
});
