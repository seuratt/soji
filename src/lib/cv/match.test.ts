import { describe, expect, it } from "vitest";
import { matchJobs, scoreJob, type MatchJob } from "./match";
import { parsePrefs, type CvPrefs } from "./prefs";

const job = (o: Partial<MatchJob> & { id: string }): MatchJob => ({
  company: "Mercor",
  location: "Worldwide",
  remote: true,
  contractType: "CONTRACT",
  salaryMin: null,
  salaryMax: null,
  categories: ["ai-evaluator"],
  languages: [],
  ...o,
});
const prefs = (o: Record<string, unknown> = {}) => parsePrefs({ goal: "ai_training", roleTypes: ["rlhf"], countries: ["PT"], languages: ["en", "pt"], englishLevel: "fluent", ...o }) as CvPrefs;

describe("SOJI matching", () => {
  it("excludes a role the person is not eligible for", () => {
    expect(scoreJob(job({ id: "a", location: "United States" }), prefs(), "other_expert")).toBeNull();
    expect(scoreJob(job({ id: "b", location: "United States, United Kingdom, Europe, or Australia" }), prefs(), "other_expert")).not.toBeNull();
  });
  it("excludes on-site roles and roles needing a language the person lacks", () => {
    expect(scoreJob(job({ id: "a", remote: false, location: "Lisbon" }), prefs(), "other_expert")).toBeNull();
    expect(scoreJob(job({ id: "b", languages: ["german"] }), prefs(), "other_expert")).toBeNull();
    expect(scoreJob(job({ id: "c", languages: ["portuguese"] }), prefs(), "other_expert")?.reason.language).toBe("pt");
  });
  it("needs a role fit: goal and country alone are not a match", () => {
    expect(scoreJob(job({ id: "a", categories: ["legal"] }), prefs(), "other_expert")).toBeNull();
    // a domain expert matches their own field
    expect(scoreJob(job({ id: "b", categories: ["legal"] }), prefs({ roleTypes: ["domain_expert"] }), "legal")?.reason.role).toBe("domain_expert");
  });
  it("shows a profession-specific role only to people from that field", () => {
    const legal = job({ id: "a", categories: ["ai-evaluator", "legal"] });
    expect(scoreJob(legal, prefs(), "healthcare")).toBeNull();
    expect(scoreJob(legal, prefs(), "legal")).not.toBeNull();
    // a profession role the person picked counts as their field
    const code = job({ id: "b", categories: ["ai-evaluator", "software-engineering"] });
    expect(scoreJob(code, prefs({ goal: "both", roleTypes: ["rlhf", "software_it"] }), "other_expert")).not.toBeNull();
  });
  it("returns nothing rather than weak roles when nothing fits", () => {
    expect(matchJobs([job({ id: "a", categories: ["sales-marketing"] }), job({ id: "b", location: "Canada" })], prefs(), "other_expert")).toEqual([]);
  });
  it("orders by score and keeps input order on ties", () => {
    const jobs = [job({ id: "a" }), job({ id: "b", salaryMax: 40 }), job({ id: "c" })];
    const out = matchJobs(jobs, prefs({ payFloorBand: "35", jobTypes: ["part_time"] }), "other_expert").map((m) => m.job.id);
    expect(out).toEqual(["b", "a", "c"]);
  });
  it("only gives reasons that scored", () => {
    const m = scoreJob(job({ id: "a" }), prefs(), "other_expert")!;
    expect(m.reason).toEqual({ goal: "ai", role: "rlhf", country: "worldwide", language: "en", type: undefined, pay: undefined });
  });
});

describe("wizard answers", () => {
  it("drops unknown values and treats a skip as no preferences", () => {
    expect(parsePrefs({ goal: "x" })).toBeNull();
    expect(parsePrefs({ goal: "ai_training", roleTypes: ["support"], countries: ["PT"] })).toBeNull(); // remote role not offered for AI goal
    const p = parsePrefs({ goal: "both", roleTypes: ["rlhf", "support", "design", "writing"], countries: ["pt", "XX", "WW"], languages: ["en", "klingon"] })!;
    expect(p.roleTypes).toEqual(["rlhf", "support", "design"]);
    expect(p.countries).toEqual(["WW"]);
    expect(p.languages).toEqual(["en"]);
  });
});

describe("ordering by the person's own CV", () => {
  const designer = prefs({ goal: "both", roleTypes: ["design", "rlhf"] });
  const withTitle = (id: string, title: string, categories: string[]) => ({ ...job({ id, categories }), translation: { title, summary: "", description: "" } });
  it("leaves out a role about a subject the CV never mentions", () => {
    const jobs = [withTitle("food", "AI Response Evaluator for Food Delivery", ["ai-evaluator"]), withTitle("ux", "UX Design Evaluator for AI Interfaces", ["ai-evaluator", "design-creative"])];
    const plain = matchJobs(jobs, designer, "creative_media");
    const withCv = matchJobs(jobs, designer, "creative_media", "Product Designer. UX/UI design, interface prototyping, design systems in Figma.");
    expect(plain.map((m) => m.job.id).sort()).toEqual(["food", "ux"]);
    expect(withCv.map((m) => m.job.id)).toEqual(["ux"]);
  });
  it("keeps a subject role when the CV is about that subject, and keeps generic roles", () => {
    const jobs = [withTitle("food", "AI Response Evaluator for Food Delivery", ["ai-evaluator"]), withTitle("gen", "AI Response Evaluator", ["ai-evaluator"])];
    expect(matchJobs(jobs, designer, "creative_media", "Operations manager at a food delivery startup").map((m) => m.job.id).sort()).toEqual(["food", "gen"]);
    expect(matchJobs(jobs, designer, "creative_media", "Product designer, Figma").map((m) => m.job.id)).toEqual(["gen"]);
  });
  it("judges the English title, whatever language the page is in", () => {
    const pt = { ...job({ id: "food", categories: ["ai-evaluator"] }), enTitle: "AI Response Evaluator for Food Delivery", translation: { title: "Avaliador de Respostas de IA para Entregas de Comida", summary: "", description: "" } };
    expect(matchJobs([pt], designer, "creative_media", "Product designer, Figma")).toEqual([]);
  });
});
