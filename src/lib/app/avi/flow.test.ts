import { describe, expect, it } from "vitest";
import { AVI_STEPS, comboAfter, draftWorthImporting, emptyDraft, interestedSlugs, nextStep, parseDraft, pickMissionJobs, prevStep, questionProgress, stepReady } from "./flow";

describe("Avi draft", () => {
  it("keeps valid answers and drops unknown ones", () => {
    const d = parseDraft({ v: 1, goal: "remote_general", roles: ["design", "design", "hack"], country: "pt", why: ["remote", "x"], weekly: 5, picks: { "job-a": true, "job-b": false, "BAD SLUG": true, "job-c": "yes" }, wantsPro: true, ignited: 1, startedAt: 10 });
    expect(d).toEqual({ v: 1, goal: "remote_general", roles: ["design"], country: "PT", why: ["remote"], weekly: 5, picks: { "job-a": true, "job-b": false }, wantsPro: true, ignited: false, startedAt: 10 });
  });
  it("refuses other versions and junk", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("x")).toBeNull();
    expect(parseDraft({ v: 2 })).toBeNull();
  });
  it("rejects a weekly goal outside the four choices and an unknown country", () => {
    const d = parseDraft({ v: 1, weekly: 7, country: "XX" })!;
    expect(d.weekly).toBeNull();
    expect(d.country).toBeNull();
  });
  it("caps the number of picks", () => {
    const picks = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`j-${i}`, true]));
    expect(Object.keys(parseDraft({ v: 1, picks })!.picks)).toHaveLength(10);
  });
  it("lists the interested slugs and needs roles to import", () => {
    expect(interestedSlugs({ picks: { a: true, b: false, c: true } })).toEqual(["a", "c"]);
    expect(draftWorthImporting(emptyDraft())).toBe(false);
    expect(draftWorthImporting({ ...emptyDraft(), roles: ["design"] })).toBe(true);
  });
});

describe("Avi steps", () => {
  it("walks forward and back without leaving the list", () => {
    expect(nextStep("hello")).toBe("promise");
    expect(nextStep("account")).toBe("account");
    expect(prevStep("hello")).toBe("hello");
    expect(AVI_STEPS.indexOf("offer")).toBeLessThan(AVI_STEPS.indexOf("mission"));
    expect(AVI_STEPS.indexOf("account")).toBeGreaterThan(AVI_STEPS.indexOf("ceremony"));
  });
  it("blocks Continuar until the question is answered", () => {
    const d = emptyDraft();
    expect(stepReady("goal", d, 5)).toBe(false);
    expect(stepReady("goal", { ...d, goal: "both" }, 5)).toBe(true);
    expect(stepReady("mission", { ...d, picks: { a: true, b: false } }, 5)).toBe(false);
    expect(stepReady("mission", { ...d, picks: { a: true, b: false } }, 2)).toBe(true);
    expect(stepReady("mission", d, 0)).toBe(false);
    expect(stepReady("hello", d, 5)).toBe(true);
  });
  it("counts the six questions on the bar", () => {
    expect(questionProgress("hello")).toBe(0);
    expect(questionProgress("goal")).toBe(1);
    expect(questionProgress("weekly")).toBe(5);
    expect(questionProgress("offer")).toBe(5);
    expect(questionProgress("mission")).toBe(6);
    expect(questionProgress("account")).toBe(6);
  });
});

describe("Avi mission", () => {
  it("keeps the combo while answers come in rhythm", () => {
    expect(comboAfter([])).toBe(0);
    expect(comboAfter([0])).toBe(1);
    expect(comboAfter([0, 5_000, 9_000])).toBe(3);
    expect(comboAfter([0, 5_000, 60_000, 61_000])).toBe(2);
  });
  it("picks fitting jobs, one per company first", () => {
    const j = (slug: string, company: string, cat: string) => ({ slug, company, categories: [cat] });
    const jobs = [j("a1", "A", "design-creative"), j("a2", "A", "design-creative"), j("b1", "B", "design-creative"), j("x", "X", "sales-marketing"), j("c1", "C", "design-creative")];
    const r = pickMissionJobs(jobs, new Set(["design-creative"]), 3);
    expect(r.count).toBe(4);
    expect(r.jobs.map((x) => x.slug)).toEqual(["a1", "b1", "c1"]);
  });
});
