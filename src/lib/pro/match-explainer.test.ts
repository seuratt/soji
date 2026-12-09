import { describe, expect, it, vi } from "vitest";

const techJobs = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { techJob: techJobs } }));
vi.mock("@/lib/jobs", () => ({ getActiveJobs: async () => [] }));
vi.mock("@/lib/tech-jobs/settings", () => ({ getTechSettings: async () => ({ publicOn: true }) }));

import { pointsScore, worldExplain, worldTerms } from "@/lib/app/world-score";
import { DEMO_AREAS, DEMO_LOCKED_ROWS, demoInputs, demoMatches, pickDemo, type DemoJob } from "./demo-match";
import { EXPLAINER_COPY } from "./match-explainer-copy";

describe("/pro how we calculate · the example is the App's real score", () => {
  const terms = worldTerms({ profession: "Product Designer" }, ["Figma", "Design systems"]);
  const ad = { title: "Senior Product Designer", translation: { description: "You will use Figma and own our design systems." } };
  it("profession 40 + written in the title 25 + 2 skills 8 = 73 points → 94%", () => {
    const e = worldExplain(ad, terms);
    expect(e.pts).toBe(73);
    expect(e.parts.skills).toEqual(["Figma", "Design systems"]);
    expect(pointsScore(e.pts)).toBe(94);
  });
  it("without the CV skills: 65 → 89%; a neighbouring UX Designer role with Figma: 44 → 76%", () => {
    expect(pointsScore(worldExplain(ad, worldTerms({ profession: "Product Designer" }, [])).pts)).toBe(89);
    const ux = worldExplain({ title: "UX Designer", translation: { description: "Figma" } }, terms);
    expect([ux.pts, pointsScore(ux.pts)]).toEqual([44, 76]);
  });
  it("every language states the same numbers and has the same shape", () => {
    const shape = (o: unknown): unknown => (Array.isArray(o) ? o.map(shape) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o);
    for (const [loc, c] of Object.entries(EXPLAINER_COPY)) {
      expect(shape(c), loc).toEqual(shape(EXPLAINER_COPY.en));
      expect(c.how.exampleSteps.map((s) => s.pts), loc).toEqual(["+40", "+25", "+8"]);
      for (const n of ["73", "94", "65", "89", "44", "76", "85", "70", "18", "97"]) expect(JSON.stringify(c.how), `${loc} ${n}`).toContain(n);
      expect(c.demo.match, loc).toContain("{n}");
      expect(c.demo.lockedTitle, loc).toContain("{n}");
      expect(Object.keys(c.demo.areas).sort(), loc).toEqual(Object.keys(DEMO_AREAS).sort());
    }
  });
});

describe("/pro demo", () => {
  const job = (company: string, score: number, i = 0): DemoJob & { createdAt: string } => ({ title: `${company} role ${i}`, company, source: "ai", href: `/jobs/${company}-${i}`, score, band: score >= 85 ? "top" : score >= 70 ? "high" : "mid", createdAt: `2026-12-0${(i % 9) + 1}T00:00:00Z` });
  it("shows the best 3, one per company first, and only counts the rest", () => {
    const r = pickDemo([job("a", 90, 1), job("a", 89, 2), job("b", 80), job("c", 70), job("d", 60), job("e", 55), job("f", 52), job("g", 51)]);
    expect(r.shown.map((j) => j.company)).toEqual(["a", "b", "c"]);
    expect(r.more).toBe(5);
    expect(r.locked).toEqual([89, 60, 55, 52].slice(0, DEMO_LOCKED_ROWS));
    // Locked roles leave the server as scores only.
    expect(JSON.stringify(r)).not.toContain("a role 2");
  });
  it("fills with a second role of a company when there are fewer than 3 companies", () => {
    const r = pickDemo([job("a", 90, 1), job("a", 88, 2), job("b", 80)]);
    expect(r.shown.map((j) => j.score)).toEqual([90, 80, 88]);
    expect(r).toMatchObject({ more: 0, locked: [] });
  });
  it("every area becomes a profile the App can score (role types + profession)", () => {
    for (const area of Object.keys(DEMO_AREAS) as (keyof typeof DEMO_AREAS)[]) {
      const { input, terms, chosen } = demoInputs(area, "PT");
      expect(input, area).not.toBeNull();
      expect(input!.prefs.countries).toEqual(["PT"]);
      expect(terms.labels.length + terms.phrases.length, area).toBeGreaterThan(0);
      expect(chosen.size, area).toBeGreaterThan(0);
    }
  });
});

it("excludes the Japan listing from the Portuguese demo even when the ATS says worldwide", async () => {
  const common = { title: "AI Trainer", company: "Example", location: "Remote", countries: ["worldwide"], postedAt: new Date("2026-12-09"), firstSeenAt: new Date("2026-12-09"), salary: null, facts: null };
  techJobs.findMany.mockResolvedValue([
    { ...common, id: "jp", slug: "ai-trainer-japan", title: "AI Trainer - Primary Care Doctors - Japan", description: "What you'll bring\nCurrent residence in Japan\nRegistered status as a physician with a current medical license" },
    { ...common, id: "pt", slug: "ai-trainer-portugal", description: "Candidates must reside in Portugal." },
    { ...common, id: "unclear", slug: "ai-trainer-unclear", countries: [], description: "Training and evaluating models." },
  ]);
  const result = await demoMatches("pt", "ai", "PT", "remote");
  expect(result?.shown).toEqual(expect.arrayContaining([
    expect.objectContaining({ href: "/jobs/tech-startups/ai-trainer-portugal" }),
    expect.objectContaining({ href: "/jobs/tech-startups/ai-trainer-unclear", check: true }),
  ]));
  expect(result?.shown.some((role) => role.href.includes("japan"))).toBe(false);
  expect(result?.more).toBe(0);
});
