import { describe, expect, it } from "vitest";
import { matchJobs, roleProof, scoreJob, type MatchJob } from "@/lib/cv/match";
import { parsePrefs, type CvPrefs } from "@/lib/cv/prefs";
import { engineCompat, fitBand, scoreWorldRow, worldExplain, worldTerms } from "./world-score";
import { fitOrder, pickForYou } from "./for-you-pick";
import { levelGap } from "./profile-wizard";

/**
 * APP-551 · Golden table of the matching: Pedro's real profile (what must and must not be a fit), five other personas so
 * nothing regresses for other fields, the 0–100 cap of the shared engine, the kinds of work that need proof in the
 * title, the compatibility scale (calibration) and the order by bands.
 */
const PEDRO = {
  profession: "Product Designer",
  secondaryAreas: [
    { label: "Product Designer", en: "Product Designer", esco: "soji:product-designer", kind: "o", level: "adv" },
    { label: "Programador web", en: "Web Developer", esco: "soji:web-developer", kind: "o", level: "adv" },
    { label: "Líder de design", en: "Design Lead", esco: "soji:design-lead", kind: "o", level: "adv" },
  ],
  targetTitles: ["Product Designer", "Founder & Design Engineer"],
  targetRoles: ["rlhf", "annotation", "writing_review"],
};
const SKILLS = ["Figma", "Design Systems", "React", "User Research", "Prototyping", "JavaScript"];
const pedro = worldTerms(PEDRO, SKILLS);
const row = (title: string, description = "", categories: string[] = [], company = "Acme") => ({ title, company, categories, translation: { description } });
const fits = (t: ReturnType<typeof worldTerms>, title: string, categories: string[] = [], company = "Acme") => scoreWorldRow(row(title, "", categories, company), t) !== null;

describe("APP-551 · Pedro (Product Designer, web developer and design lead)", () => {
  it.each([
    "Staff Product Designer",
    "Lead Product Designer, Growth (Mobile)",
    "Senior UX Designer",
    "Product Designer II, Design Systems",
    "Design Lead, Hinge Futures",
    "Head of Design, Global App Platforms",
    "Principal Visual Designer, Merchant",
    "UX Researcher",
    "Lead Web Designer",
    "Senior Front-end Engineer",
    "Member of Technical Staff, Full Stack",
    "Software Engineer, Full Stack — ChatGPT Voice",
    "Design Engineer (Brand Team)",
    "Senior Design Engineer",
    "Product Design Intern", // a fit by function; the level rule takes it out of Para ti (below)
  ])("fits: %s", (title) => {
    expect(fits(pedro, title)).toBe(true);
  });

  it.each([
    "Principal Robotic Controls Engineer",
    "Principal Robotics Software Engineer",
    "Mechanical Design Engineer II (Hybrid)",
    "Senior Mechanical Design Engineer I",
    "Sr. Mechanical Engineer, Machine Design (Starship)",
    "Electrical Design Engineer (Starfall Avionics)",
    "Senior Optical Engineer, Design & Architecture",
    "Sr. Design Reliability Engineer (Falcon & Dragon)",
    "Aeronautical Engineer – Subsystem Design Engineer",
    "Product Design Engineer (Early Career)",
    "Senior Packaging Product Design Engineer",
    "Staff EMC Design Engineer, Air Dominance and Strike",
    "Organizational Design Lead",
    "Process Design Consultant II- Global Credit Ops",
    "Senior Manager, Development and Design Transfer",
    "Senior Software Engineer- UI Automation",
    "Senior/Staff Systems Engineer - System Safety Engineering and Analysis",
    "Staff Software Engineer, Platform Engineering",
    "Senior Staff Software Engineer, Automation",
    "Lead Security Engineer, Cloud Infrastructure",
    "Structural Designer",
    "Sr. PCB Designer (Starshield)",
    "Senior Interior Designer, Robot Industrial Design",
    "Senior Designer, Men's Outerwear",
    "Senior Embedded Software Designer",
    "Principal, Executive Communications",
    "Red Team Lead",
    "Founding Engineer",
    "Sr. Engineering Design Manager – 3",
    "European Chiller Engineering Design Manager",
    "Learning Experience Designer",
  ])("does not fit: %s", (title) => {
    expect(fits(pedro, title)).toBe(false);
  });

  it("generic words of a free title never score alone; its parts are recognised ('Founder & Design Engineer')", () => {
    expect(pedro.phrases.map((p) => p.text)).not.toContain("founder");
    expect(worldExplain(row("Founder"), pedro).pts).toBe(0);
    expect(worldExplain(row("Senior Engineer"), pedro).pts).toBe(0);
    expect(fits(pedro, "Design Engineer")).toBe(true);
  });

  it("the database pre-filter uses precise words only (never a lone 'design' or 'engineer')", () => {
    const all = [...pedro.keywords, ...pedro.areaKeywords];
    expect(all).toEqual(expect.arrayContaining(["product designer", "ux", "design lead", "full stack"]));
    expect(all).not.toContain("design");
    expect(all).not.toContain("engineer");
    expect(all).not.toContain("founder");
  });

  it("the kinds of work he chose count only with proof in the title (AI training, writing review)", () => {
    expect(fits(pedro, "Red Team Lead", ["ai-safety-red-teaming"])).toBe(false);
    expect(fits(pedro, "Principal, Executive Communications", ["writing-editing"])).toBe(false);
    expect(fits(pedro, "AI Trainer — Writing", ["ai-evaluator"])).toBe(true);
    expect(fits(pedro, "Senior Copy Editor", ["writing-editing"])).toBe(true);
    expect(worldExplain(row("AI Trainer — Writing", "", ["ai-evaluator"]), pedro).parts.type).toBe("rlhf");
  });

  it("level: two or more levels away is not a fit for Para ti (stays in Todas with the note)", () => {
    for (const t of ["Product Design Intern", "Product Design Engineer (Early Career)", "Junior Product Designer", "Graduate Engineer"]) expect(levelGap(t, "lead")).toBe(true);
    for (const t of ["Staff Product Designer", "Senior Product Designer", "Product Designer"]) expect(levelGap(t, "lead")).toBe(false);
    for (const t of ["Principal Product Designer", "Staff Product Designer", "Director of Design", "VP, Design", "Head of Design"]) expect(levelGap(t, "junior")).toBe(true);
    expect(levelGap("Senior Product Designer", "mid")).toBe(false);
  });
});

describe("APP-551 · the compatibility scale (0–100, the same for every source)", () => {
  it("exact profession with skills ≈ 90–97; a secondary area alone ≈ 70–80; never above 97 on titles", () => {
    const exact = scoreWorldRow(row("Senior Product Designer", "Figma, design systems and user research"), pedro)!;
    expect(exact).toBeGreaterThanOrEqual(90);
    expect(exact).toBeLessThanOrEqual(97);
    const area = scoreWorldRow(row("Full Stack Software Engineer, Travel"), pedro)!;
    expect(area).toBeGreaterThanOrEqual(70);
    expect(area).toBeLessThanOrEqual(80);
    expect(scoreWorldRow(row("Staff Product Designer, Design Systems", "Figma React design systems user research prototyping javascript"), pedro)).toBeLessThanOrEqual(97);
  });

  it("an engine match is rescored on the same scale; a chosen kind of work with proof is 70–84; unrelated titles drop", () => {
    const chosen = new Set(PEDRO.targetRoles);
    const pd = engineCompat({ title: "Senior Product Designer", company: "Acme", body: "Figma" }, 100, "design", pedro, chosen);
    expect(pd.score).toBeGreaterThanOrEqual(90);
    expect(pd.parts.label).toEqual({ from: "profession", text: "Product Designer" });
    const ai = engineCompat({ title: "AI Writing Evaluator", company: "Mercor" }, 95, "rlhf", pedro, chosen);
    expect(ai.score).toBeGreaterThanOrEqual(70);
    expect(ai.score).toBeLessThanOrEqual(84);
    expect(ai.parts.type).toBe("rlhf");
    expect(fitBand(ai.score)).not.toBe("top");
    expect(engineCompat({ title: "Payroll Specialist", company: "Acme" }, 90, "operations", pedro, chosen).score).toBeNull();
    // An old profile with only role types keeps the engine's own score (capped at 100).
    expect(engineCompat({ title: "Anything", company: "Acme" }, 115, "rlhf", null, chosen).score).toBe(100);
  });

  it("fit bands: very high ≥ 85, high 70–84, medium below", () => {
    expect([fitBand(97), fitBand(85), fitBand(84), fitBand(70), fitBand(69), fitBand(null)]).toEqual(["top", "top", "high", "high", "mid", "mid"]);
  });
});

describe("APP-551 · the shared engine (SOJI and Tech & Startups)", () => {
  const job = (o: Partial<MatchJob> & { id: string }): MatchJob => ({ company: "Acme", location: "Worldwide", remote: true, contractType: "CONTRACT", salaryMin: null, salaryMax: 60, categories: ["ai-evaluator"], languages: [], ...o });
  const prefs = (o: Record<string, unknown> = {}) => parsePrefs({ goal: "both", roleTypes: ["rlhf", "writing_review"], countries: ["PT"], languages: ["en", "pt"], englishLevel: "fluent", jobTypes: ["contract"], payFloorBand: "20", ...o }) as CvPrefs;

  it("never scores above 100, even with CV relevance points", () => {
    const j = job({ id: "a", company: "Mercor", enTitle: "AI Trainer Product Designer Figma React", translation: { title: "AI Trainer Product Designer Figma React", summary: "product designer figma react prototyping", description: "" } });
    const m = scoreJob(j, prefs(), "other_expert", new Set(["product", "designer", "figma", "react", "prototyping", "trainer"]))!;
    expect(m).not.toBeNull();
    expect(m.score).toBeLessThanOrEqual(100);
    expect(m.rank!).toBeGreaterThan(100);
    for (const x of matchJobs([j, job({ id: "b", company: "Mercor", enTitle: "Rater" })], prefs(), "other_expert", "product designer figma react prototyping trainer")) expect(x.score).toBeLessThanOrEqual(100);
  });

  it("a kind of work reached only by board categories needs proof in the title (or an AI-training platform)", () => {
    expect(scoreJob(job({ id: "r", company: "Supabase", categories: ["ai-safety-red-teaming"], enTitle: "Red Team Lead" }), prefs(), "other_expert")).toBeNull();
    expect(scoreJob(job({ id: "w", company: "Wikimedia Foundation", categories: ["writing-editing"], enTitle: "Principal, Executive Communications" }), prefs(), "other_expert")).toBeNull();
    expect(scoreJob(job({ id: "e", company: "Wikimedia Foundation", categories: ["writing-editing"], enTitle: "Senior Copy Editor" }), prefs(), "other_expert")?.reason.role).toBe("writing_review");
    expect(scoreJob(job({ id: "m", company: "Mercor", categories: ["ai-evaluator"], enTitle: "Physics Expert" }), prefs(), "other_expert")?.reason.role).toBe("rlhf");
    expect(roleProof("rlhf", "AI Red Teamer", "Acme")).toBe(true);
    expect(roleProof("rlhf", "Red Team Lead", "Supabase")).toBe(false);
    expect(roleProof("design", "Anything", "Acme")).toBe(true);
  });
});

describe("APP-551 · order by bands (Para ti and the top of Todas)", () => {
  it("a 95 with a note never goes after a 74; notes go last only within a band", () => {
    const r = (slug: string, score: number, note = false) => ({ slug, score, matched: true, elig: { status: "ok" }, fit: note ? { eligible: true, reasons: [{ blocking: false }] } : null });
    const rows = [r("mid", 66), r("high", 74), r("topNote", 95, true), r("top", 88), r("highNote", 80, true)];
    expect(pickForYou(rows).map((x) => x.slug)).toEqual(["top", "topNote", "high", "highNote", "mid"]);
    expect(fitOrder({ score: 95, fit: { eligible: true, reasons: [{ blocking: false }] } }, { score: 74 })).toBeLessThan(0);
  });
});

describe("APP-551 · other personas keep their matches (no regression)", () => {
  it("mechanical engineer: gets mechanical design roles by their own words, not product design", () => {
    const t = worldTerms({ profession: "Engenheiro mecânico", professionEn: "Mechanical Engineer" }, ["SolidWorks"]);
    expect(fits(t, "Mechanical Design Engineer II (Hybrid)")).toBe(true);
    expect(fits(t, "Senior Mechanical Engineer")).toBe(true);
    expect(fits(t, "Product Designer")).toBe(false);
    expect(fits(t, "Software Engineer")).toBe(false);
    expect(t.keywords).toContain("mechanical");
    expect(t.keywords).not.toContain("engineer");
  });
  it("nurse: nursing roles by the profession's words (pt and en)", () => {
    const t = worldTerms({ profession: "Enfermeira", professionEn: "Nurse" }, []);
    expect(fits(t, "Enfermeira de cuidados gerais")).toBe(true);
    expect(fits(t, "Registered Nurse - ICU")).toBe(true);
    expect(fits(t, "Software Engineer")).toBe(false);
    expect(fits(t, "Product Designer")).toBe(false);
  });
  it("accountant: accounting roles, not sales account executives", () => {
    const t = worldTerms({ profession: "Contabilista", professionEn: "Accountant" }, ["Excel"]);
    expect(fits(t, "Senior Accountant")).toBe(true);
    expect(fits(t, "Tax Accountant")).toBe(true);
    expect(fits(t, "Account Executive, Enterprise")).toBe(false);
    expect(fits(t, "Product Designer")).toBe(false);
  });
  it("backend developer: backend roles, not robotics or controls", () => {
    const t = worldTerms({ profession: "Backend Developer", secondaryAreas: [{ label: "Python", level: "adv", kind: "free" }] }, ["Python", "PostgreSQL"]);
    expect(fits(t, "Senior Backend Engineer (Python)")).toBe(true);
    expect(fits(t, "Software Engineer, Platform")).toBe(true);
    expect(fits(t, "Principal Robotics Software Engineer")).toBe(false);
    expect(fits(t, "Principal Robotic Controls Engineer")).toBe(false);
    expect(fits(t, "Product Designer")).toBe(false);
  });
  it("AI trainer: AI-training roles with proof in the title, not every red team", () => {
    const t = worldTerms({ profession: "AI Trainer", targetRoles: ["rlhf", "annotation"] }, []);
    expect(fits(t, "AI Trainer — Spanish", ["ai-evaluator"])).toBe(true);
    expect(fits(t, "Data Annotator", ["data-collection-annotation"])).toBe(true);
    expect(fits(t, "Red Team Lead", ["ai-safety-red-teaming"])).toBe(false);
    expect(fits(t, "Mechanical Design Engineer")).toBe(false);
  });
});
