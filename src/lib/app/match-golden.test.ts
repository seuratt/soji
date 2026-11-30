import { describe, expect, it } from "vitest";
import { matchJobs, roleProof, scoreJob, type MatchJob } from "@/lib/cv/match";
import { parsePrefs, type CvPrefs } from "@/lib/cv/prefs";
import { engineCompat, fitBand, scoreWorldRow, worldExplain, worldTerms } from "./world-score";
import { fitOrder, pickForYou } from "./for-you-pick";
import { levelGap } from "./profile-wizard";
import { profileToPrefs } from "./match-adapter";
import { missingLanguages, withNotFit } from "./jobs-feed";
import { fitPercent } from "./fit-band";
import { coreWords, stripSector } from "./world-score";
import { exactOccupationEn, headNounFallback, scoringProfile, typedMatch } from "./profession-text";
import { isAiCompany } from "@/lib/cv/ai-company";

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
    // QA B2: ordinary words are the subject of the role, not another field.
    "Frontend Engineer, Test Platform",
    "Front-end Developer, Network Tools",
    "Senior Frontend Engineer, Safety",
    "Lead Designer, Space Systems UI",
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
    // QA I3: other domains and engineering titles.
    "Senior Design Engineer (Hazardous Environments)",
    "Digital Enterprise Architect (Associate Director) - Proposal and Front End of the Business (Hybrid)",
    "Staff Software Engineer, CV UX",
    "Software Engineer, Discovery UX",
    "Hardware Interaction Designer",
    "Senior Designer, Performance Marketing",
    "Production Designer",
    "Creative Producer",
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
    expect(all).toEqual(expect.arrayContaining(["product designer", "ux designer", "design lead", "full stack"]));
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

describe("APP-551 QA round", () => {
  it("B1: the App keeps every role the profession, the areas and the choices open (design and software for Pedro)", () => {
    const r = profileToPrefs({ ...PEDRO, targetField: null, country: "PT", workAuth: [], languages: [{ code: "en", level: "C2" }, { code: "pt", level: "native" }], hoursPerWeek: null, minHourlyUsd: null })!;
    expect(r.prefs.roleTypes).toEqual(expect.arrayContaining(["rlhf", "annotation", "writing_review", "design", "software_it"]));
  });

  it("B2: a back-end developer keeps back-end roles whatever their subject; robotics and controls stay out", () => {
    const t = worldTerms({ profession: "Backend Developer", targetTitles: ["Backend Engineer"] }, ["Python"]);
    for (const x of ["Senior Backend Engineer, Payment Processing", "Backend Engineer, Test Infrastructure", "Backend Engineer - Network Services", "Backend Engineer (Automation)", "Backend Engineer, Identity Verification", "Backend Engineer, Materials Science"])
      expect(fits(t, x)).toBe(true);
    for (const x of ["Principal Robotics Software Engineer", "Principal Robotic Controls Engineer", "Test Engineer", "Mechanical Design Engineer"]) expect(fits(t, x)).toBe(false);
  });

  it("I3: 'Design System' in an engineering title is the front-end area, never 'your profession'", () => {
    const e = worldExplain(row("Engineering Manager - Design System"), pedro);
    expect(e.parts.label?.from).toBe("area");
    expect(e.parts.label?.text).toBe("Programador web");
  });

  it("I4: nurse and chef by the head of their ESCO label or their own words", () => {
    const nurse = worldTerms({ profession: "Enfermeira", professionEn: "nurse responsible for general care" }, []);
    for (const x of ["Registered Nurse - ICU", "Clinic Nurse RN", "Nursing Assistant", "Enfermeira de cuidados gerais"]) expect(fits(nurse, x)).toBe(true);
    for (const x of ["Software Engineer", "Care Coordinator"]) expect(fits(nurse, x)).toBe(false);
    const chef = worldTerms({ profession: "Chef de cozinha", professionEn: "cook" }, []);
    for (const x of ["Head Chef", "Sous Chef", "Line Cook", "Resident Chef"]) expect(fits(chef, x)).toBe(true);
    expect(fits(chef, "Kitchen Designer")).toBe(false);
    expect(coreWords("nurse responsible for general care")).toEqual(["nurse"]);
    expect(coreWords("chef de cozinha")).toEqual(["chef"]);
    // An area no concept knows counts by its words.
    const area = worldTerms({ profession: "Assistente", secondaryAreas: [{ label: "Enfermagem", en: "nursing", level: "adv", kind: "free" }] }, []);
    expect(fits(area, "Nursing Assistant")).toBe(true);
  });

  it("I5: an AI trainer gets trainer / annotation roles, never AI engineering", () => {
    const t = worldTerms({ profession: "Treinador de IA", targetRoles: ["rlhf", "annotation"] }, []);
    expect(t.keywords).toEqual(expect.arrayContaining(["ai trainer", "annotator", "labeling", "evaluator"]));
    for (const x of ["Data Labeling Associate", "AI Evaluator", "Portuguese (Portugal) Linguistic Evaluator", "AI Tutor"]) expect(fits(t, x)).toBe(true);
    expect(fits(t, "Staff AI Engineer - Agent Evaluation Platform", ["ai-evaluator"])).toBe(false);
    expect(roleProof("rlhf", "Staff AI Engineer - Agent Evaluation Platform", "doctolib")).toBe(false);
  });

  it("I6: accountant roles above banking; a sector word is not the job", () => {
    const t = worldTerms({ profession: "Contabilista", professionEn: "Accountant" }, []);
    const acc = scoreWorldRow(row("Accountant"), t)!;
    expect(acc).toBeGreaterThan(80);
    expect(fits(t, "Senior Banker")).toBe(false);
    expect(fits(t, "Financial Solutions Advisor")).toBe(false);
    expect(fits(t, "Partnership Manager - Accountant Sector")).toBe(false);
    expect(fits(t, "Business Development Representative (Accountant partnerships)")).toBe(false);
    expect(stripSector("Software Engineer, Public Sector").trim()).toBe("Software Engineer");
  });

  it("I7: a title that asks for a language the person does not list is not a fit (with the reason)", () => {
    const pt = new Set(["pt", "en"]);
    expect(missingLanguages("Customer Support Agent - (Chinese / Russian / French Speaking)", pt).sort()).toEqual(["fr", "ru", "zh"]);
    expect(missingLanguages("Customer Support Agent - Portuguese Speaking", pt)).toEqual([]);
    expect(missingLanguages("German Market Product Designer", pt)).toEqual([]); // no language ask
    expect(missingLanguages("French Speaking Agent", new Set())).toEqual([]);
    const r = withNotFit({ matched: false, score: 80, title: "Agent - French Speaking", missingLangs: ["fr"] });
    expect(r.notFit).toEqual({ kind: "language", langs: ["fr"] });
  });

  it("I8: a chosen role type without proof in the title shows at most 70", () => {
    const t = worldTerms({ profession: "Product Designer", targetRoles: ["design"] }, []);
    expect(engineCompat({ title: "Creative Producer", company: "Acme" }, 95, "design", t, new Set(["design"])).score).toBeLessThanOrEqual(70);
  });

  it("I1: one rule for the %: no % on a role that is not a fit, a ruled-out one or the free plan", () => {
    expect(fitPercent({ matched: true, score: 92.4 }, true)).toBe(92);
    expect(fitPercent({ matched: false, score: 95 }, true)).toBeNull();
    expect(fitPercent({ matched: true, score: 95, elig: { status: "no" } }, true)).toBeNull();
    expect(fitPercent({ matched: true, score: 95, fit: { eligible: false } }, true)).toBeNull();
    expect(fitPercent({ matched: true, score: 95 }, false)).toBeNull();
    const lv = withNotFit({ matched: false, score: 95, title: "2027 Product Designer Intern", levelGap: true });
    expect(lv.notFit).toEqual({ kind: "level", dir: "below" });
  });

  it("M4: AI-training companies by whole words", () => {
    expect(isAiCompany("Mercor")).toBe(true);
    expect(isAiCompany("Turing")).toBe(true);
    expect(isAiCompany("Re:Build Manufacturing")).toBe(false);
    expect(isAiCompany("Micron Semiconductor Manufacturing")).toBe(false);
  });
});

describe("APP-551 QA round 3", () => {
  const free = (o: Record<string, unknown>) => worldTerms(scoringProfile(o as { profession?: string }), []);

  it("R2-B1: typed text takes an ESCO label only when ESCO has exactly that label", () => {
    expect(exactOccupationEn("Contabilista")).toBe("accountant");
    expect(exactOccupationEn("Enfermeira de cuidados gerais")).toBe("nurse responsible for general care");
    for (const x of ["Enfermeira", "Enfermagem", "Motorista", "Enfermeira obstetra"]) expect(exactOccupationEn(x)).toBeNull();
  });

  it("R2-B1: a nurse typed by hand never gets IT Security Officer nor veterinary roles", () => {
    for (const t of [free({ profession: "Enfermeira", secondaryAreas: [{ label: "Enfermagem", level: "adv", kind: "free" }] }), free({ profession: "Enfermeira de cuidados gerais" })]) {
      for (const x of ["IT Security Officer", "Contract Mobile Veterinary Technician / Assistant", "Office Manager", "Software Engineer, Nurse Scheduling", "Product Designer, Nursing App"]) expect(fits(t, x)).toBe(false);
      expect(fits(t, "Enfermeira de cuidados gerais")).toBe(true);
    }
    expect(fits(free({ profession: "Enfermeira de cuidados gerais" }), "Registered Nurse - ICU")).toBe(true);
    expect(fits(free({ profession: "Motorista" }), "Motorista de pesados")).toBe(true);
  });

  it("R2-B1: a looked-up label never opens concepts; 'office' is not 'Officer'", () => {
    const t = worldTerms({ profession: "Recepcionista", professionEn: "office assistant", professionEnLookedUp: true }, []);
    expect(fits(t, "IT Security Officer")).toBe(false);
    const admin = worldTerms({ profession: "Assistente administrativa" }, []);
    expect(fits(admin, "IT Security Officer")).toBe(false);
    expect(fits(admin, "Office Assistant")).toBe(true);
  });

  it("R2-I1: a chosen role type without proof stays in the medium band (69)", () => {
    const t = worldTerms({ profession: "Product Designer", targetRoles: ["design"] }, []);
    const c = engineCompat({ title: "Creative Producer", company: "Linear" }, 100, "design", t, new Set(["design"]));
    expect(c.score).toBe(69);
    expect(fitBand(c.score)).toBe("mid");
  });

  it("R2-I2: 'Anotação de dados' is AI training only, not data engineering", () => {
    const t = worldTerms({ profession: "Treinador de IA", secondaryAreas: [{ label: "Anotação de dados", level: "adv", kind: "free" }] }, []);
    for (const x of ["Head of Data Science", "Data Engineer (Natural Gas)", "Data Center Hardware Operations Site Manager"]) expect(fits(t, x)).toBe(false);
    expect(fits(t, "Data Annotation Specialist")).toBe(true);
  });

  it("R2-I3: a sector suffix goes, the function stays", () => {
    expect(fits(pedro, "Senior Product Designer - Partnerships")).toBe(true);
    const acc = worldTerms({ profession: "Contabilista", professionEn: "Accountant" }, []);
    expect(fits(acc, "Senior Accountant - Partnerships")).toBe(true);
    expect(fits(acc, "Partnership Manager - Accountant Sector")).toBe(false);
  });

  it("R2-I4: evaluator / rater / reviewer only in an AI context", () => {
    const t = worldTerms({ profession: "Treinador de IA" }, []);
    for (const x of ["Credit Evaluator", "Mortgage Evaluator", "Real Estate Evaluator", "Product Evaluator"]) expect(fits(t, x)).toBe(false);
    for (const x of ["AI Evaluator", "Search Quality Rater", "LLM Response Reviewer"]) expect(fits(t, x)).toBe(true);
    expect(roleProof("rlhf", "Credit Evaluator", "Acme")).toBe(false);
    expect(roleProof("rlhf", "AI Model Evaluator", "Acme")).toBe(true);
    expect(roleProof("annotation", "Member of Technical Staff, Annotation UI", "Mercor")).toBe(false);
    expect(roleProof("annotation", "Avaliador de QA de Folhas de Cálculo", "Mercor")).toBe(true);
  });

  it("R2-M1/M2: only real language asks count", () => {
    const pt = new Set(["pt", "en"]);
    for (const x of ["Senior React Native Engineer - German team", "iOS Engineer (Native) - French market", "Native Mobile Engineer, Spanish Expansion", "Product Designer, Spanish market"]) expect(missingLanguages(x, pt)).toEqual([]);
    expect(missingLanguages("Customer Support Agent - (Ukrainian Speaking)", pt)).toEqual(["uk"]);
    expect(missingLanguages("German-speaking Account Manager", pt)).toEqual(["de"]);
    expect(missingLanguages("Support Specialist, fluent German", pt)).toEqual(["de"]);
    expect(missingLanguages("Native Japanese Speaker - AI Trainer", pt)).toEqual(["ja"]);
  });

  it("R2-M3: customer support only", () => {
    const t = worldTerms({ profession: "Apoio ao cliente" }, []);
    for (const x of ["F135 Technical Data Customer Support Engineer", "Purchasing / Fabrication Support Assistant", "Sales Support Engineer Marine Fire & Security"]) expect(fits(t, x)).toBe(false);
    expect(fits(t, "Customer Support Specialist")).toBe(true);
    const chef = worldTerms({ profession: "Chef de cozinha" }, []);
    expect(fits(chef, "Software Engineer, Chef Infrastructure")).toBe(false);
    expect(fits(chef, "Head Chef")).toBe(true);
  });
});

describe("APP-551 round 4 · head-noun fallback for typed professions", () => {
  const free = (o: Record<string, unknown>) => worldTerms(scoringProfile(o as { profession?: string }), []);

  it("finds one English head noun when the ESCO labels that start with the text agree", () => {
    expect(headNounFallback("Enfermeira")).toBe("nurse");
    expect(headNounFallback("Enfermagem")).toBe("nurse");
    expect(headNounFallback("Motorista")).toBe("driver");
    expect(headNounFallback("Chef de cozinha")).toBe("chef");
    expect(headNounFallback("Enfermeira obstetra")).toBeNull();
    expect(typedMatch("Contabilista")).toEqual({ en: "accountant", how: "exact" });
    expect(typedMatch("Enfermeira")).toEqual({ en: "nurse", how: "head" });
  });

  it("a nurse typed by hand gets nurse jobs again, never Officer, scheduling software or veterinary aides", () => {
    for (const t of [free({ profession: "Enfermeira" }), free({ profession: "Enfermeira", secondaryAreas: [{ label: "Enfermagem", level: "adv", kind: "free" }] })]) {
      for (const x of ["Registered Nurse - ICU", "Clinic Nurse, RN", "Float Registered Nurse"]) expect(fits(t, x)).toBe(true);
      for (const x of ["IT Security Officer", "Software Engineer, Nurse Scheduling", "Product Designer, Nursing App", "Office Manager"]) expect(fits(t, x)).toBe(false);
    }
  });

  it("a driver and a chef typed by hand", () => {
    const driver = free({ profession: "Motorista" });
    for (const x of ["Delivery Driver", "Truck Driver (CDL A)", "Bus Driver"]) expect(fits(driver, x)).toBe(true);
    for (const x of ["Driver Software Engineer", "Software Engineer, Driver Platform", "Product Designer", "2027 Summer Intern, PhD, Driver Understanding and Evaluation, Large Model Evaluation"]) expect(fits(driver, x)).toBe(false);
    const chef = free({ profession: "Chef de cozinha" });
    for (const x of ["Head Chef", "Sous Chef", "Resident Chef"]) expect(fits(chef, x)).toBe(true);
    for (const x of ["Software Engineer, Chef Infrastructure", "Chef(fe) d'équipe Support"]) expect(fits(chef, x)).toBe(false);
  });

  it("the fallback noun is a word only: it never opens concepts", () => {
    const t = free({ profession: "Enfermeira" });
    expect(t.labels.map((l) => l.label)).not.toContain("nurse");
    expect(t.keywords).toContain("nurse");
  });
});
