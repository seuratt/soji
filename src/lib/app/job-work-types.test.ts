import { describe, expect, it } from "vitest";
import { jobWorkTypes, sectorHit, workTypeRank } from "./job-work-types";
import { applyWizardPrefs, sortSojiJobs } from "./jobs-feed";
import { forYouCandidates } from "./for-you-pick";

describe("APP-546 job kinds (interface until APP-547)", () => {
  it("SOJI jobs are hourly; Tech roles are employment unless the title says otherwise; structured data wins", () => {
    expect(jobWorkTypes({ source: "soji", title: "Rater" })).toEqual(["hourly"]);
    expect(jobWorkTypes({ source: "tech", title: "Senior Designer" })).toEqual(["fulltime"]);
    expect(jobWorkTypes({ source: "tech", title: "Support Agent (Part-time)" })).toEqual(["parttime"]);
    expect(jobWorkTypes({ source: "tech", title: "Contract Copywriter" })).toEqual(["contract"]);
    expect(jobWorkTypes({ source: "tech", title: "Designer", employmentTypes: ["contract", "parttime"] })).toEqual(["contract", "parttime"]);
  });
  it("rank: principal 0, other wanted 1, not wanted 2, no preference null", () => {
    const soji = { source: "soji" as const, title: "Rater" };
    expect(workTypeRank(soji, [], null)).toBeNull();
    expect(workTypeRank(soji, ["hourly"], "hourly")).toBe(0);
    expect(workTypeRank(soji, ["hourly", "fulltime"], "fulltime")).toBe(1);
    expect(workTypeRank(soji, ["hourly", "fulltime"], null)).toBe(0);
    expect(workTypeRank(soji, ["fulltime"], "fulltime")).toBe(2);
  });
  it("sectors: whole words in title or company", () => {
    expect(sectorHit({ title: "Customer Support", company: "Lucky Casino Ltd" }, ["gambling"])).toBe(true);
    expect(sectorHit({ title: "Brain trainer", company: "Acme" }, ["ai"])).toBe(false);
    expect(sectorHit({ title: "ML Engineer", company: "Acme" }, ["ai"])).toBe(true);
  });
});

describe("APP-546 Para ti and the result count follow the kinds of work", () => {
  const rows = [
    { slug: "s1", source: "soji" as const, title: "AI Rater", company: "Outlier", matched: true, score: 90, elig: { status: "ok" }, createdAt: "2026-11-01" },
    { slug: "t1", source: "tech" as const, title: "Product Designer", company: "Acme", matched: true, score: 70, elig: { status: "ok" }, createdAt: "2026-11-02" },
    { slug: "t2", source: "tech" as const, title: "Support Agent", company: "Bet Casino", matched: true, score: 95, elig: { status: "ok" }, createdAt: "2026-11-03" },
  ];
  it("a kind not asked for stops being a fit (stays in the list); the principal kind comes first", () => {
    const out = applyWizardPrefs(rows, ["fulltime"], "fulltime", []);
    expect(forYouCandidates(out).map((r) => r.slug)).toEqual(["t2", "t1"]);
    expect(out.find((r) => r.slug === "s1")!.matched).toBe(false);
    const both = applyWizardPrefs(rows, ["fulltime", "hourly"], "hourly", []);
    // APP-551 (Lead, QA I2): the principal kind adds 5 points (s1 90 → 95); the order is the %, then the newest (t2).
    expect(both.find((r) => r.slug === "s1")!.score).toBe(95);
    expect(forYouCandidates(both).map((r) => r.slug)).toEqual(["t2", "s1", "t1"]);
  });
  it("avoided sectors go last among fits; nothing changes without answers", () => {
    const out = applyWizardPrefs(rows, [], null, ["gambling"]);
    // APP-551: the compatibility band comes first (t2 95 and s1 90 are "very high", t1 70 is "high"); the avoided sector
    // goes last within its band.
    expect(forYouCandidates(out).map((r) => r.slug)).toEqual(["s1", "t2", "t1"]);
    const plain = applyWizardPrefs(rows, [], null, []);
    expect(sortSojiJobs(plain).map((r) => r.slug)).toEqual(["t2", "s1", "t1"]);
  });
});
