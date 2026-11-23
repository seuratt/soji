import { describe, expect, it } from "vitest";
import { bulletEvidence, opensWithAction, type EvidenceKind } from "./evidence";
import { analyzeCv } from "./analyze";
import { extractPasted } from "./extract";
import { gradeBullets } from "./bullets";
import { runRules } from "./rules";
import { recoveredPoints, scoreFindings, isFormatCheckEvaluated } from "./score";
import { rewriteBullet } from "./teaser";
import { CLEAN_EN } from "./__fixtures__/texts";

describe("contextual evidence regression corpus", () => {
  const cases: [string, EvidenceKind][] = [
    ["Designed screen 1 for the internal operations product", "none"],
    ["Built screen 2 for the internal operations product", "none"],
    ["Developed screen 3 for the internal operations product", "none"],
    ["Built the application using React 18 and HTML5", "none"],
    ["Implemented the ISO 27001 standard across the organisation", "none"],
    ["Released version 2 of the internal dashboard", "none"],
    ["Worked in the team between 2020 and 2024", "none"],
    ["Maintained service at https://example.com/300/users", "none"],
    ["Reviewed notes [ADD: 300 notes per week]", "none"],
    ["Designed interfaces with a 99% badge", "none"],
    ["Reviewed 300 clinical notes per week", "scope"],
    ["Led a team of 8 in the product department", "scope"],
    ["Delivered 30 patient education sessions per year", "scope"],
    ["Evaluated 150 medication prompts against a safety rubric", "scope"],
    ["Founded a studio delivering 10+ projects", "scope"],
    ["Designed 3 screens for a scheduling application", "scope"],
    ["Reviewed 2024 reports using a documented checklist", "scope"],
    ["Revi 300 notas por semana", "scope"],
    ["Lidero uma equipa de 12 pessoas", "scope"],
    ["Revisé 40 informes al mes", "scope"],
    ["Reduced factual errors by 35% across model releases", "outcome"],
    ["Improved inter-rater agreement from 71% to 89%", "outcome"],
    ["Increased content production speed by 60%", "outcome"],
    ["Reduced investigation work time by more than 50%", "outcome"],
    ["Cut costs by $300 per month", "outcome"],
    ["Reduzi os erros em 20% com uma checklist", "outcome"],
    ["Reduje el tiempo de revisión en un 30%", "outcome"],
    ["Replaced paper workflows with a digital case management system", "qualitative"],
    ["Automated manual data entry for invoice processing", "qualitative"],
    ["Removed duplicate records from the customer database", "qualitative"],
    ["Improved efficiency across the entire organisation", "none"],
    ["Created innovative designs and provided excellent results", "none"],
  ];
  it.each(cases)("%s → %s", (text, expected) => {
    expect(bulletEvidence(text).kind).toBe(expected);
  });

  it.each(["Assess", "Apply", "Lead", "Review", "Design", "Led", "Built", "Reviewed"])("recognises %s as an action", (verb) => {
    expect(opensWithAction(`${verb} interfaces against documented usability criteria`)).toBe(true);
  });

  it("uses the same evidence and bullet denominator in scoring and feedback", () => {
    const text = "Experience\n- Designed screen 1 for the internal operations product\n- Built screen 2 for the internal operations product\n- Developed screen 3 for the internal operations product\nProjects\n- Reviewed 300 reports per week for a separate project";
    const analysis = analyzeCv(extractPasted(text), { field: "creative_media", country: "PT", fileType: "text" });
    const grades = gradeBullets(text);
    expect(analysis.stats.quantifiedPct).toBe(0);
    expect(analysis.stats.bullets).toBe(grades.total);
    expect(grades.total).toBe(3);
    expect(analysis.findings.find((f) => f.id === "R-D01")?.params).toMatchObject({ total: 3, without: 3 });
    expect(grades.rows.every((g) => !g.result)).toBe(true);
  });

  it("accepts concrete qualitative evidence without demanding a percentage", () => {
    const text = "Experience\n" + Array.from({ length: 3 }, () => "- Automated manual data entry for invoice processing").join("\n");
    const a = analyzeCv(extractPasted(text), { field: "other_expert", country: "PT", fileType: "text" });
    expect(a.stats.quantifiedPct).toBe(0);
    expect(a.stats.supportedPct).toBe(100);
    expect(a.findings.some((f) => f.id === "R-D01")).toBe(false);
  });

  it("does not penalise a valid email without a phone, or a phone without email", () => {
    for (const text of [CLEAN_EN.replace("+44 7700 900123", ""), CLEAN_EN.replace("alex.morgan@example.com", "")]) {
      const a = analyzeCv(extractPasted(text), { field: "healthcare", country: "GB", fileType: "text" });
      expect(a.findings.some((f) => f.id === "R-C01")).toBe(false);
    }
  });

  it("does not mistake dates for a contact method", () => {
    const text = CLEAN_EN.replace("alex.morgan@example.com", "").replace("+44 7700 900123", "") + "\nBorn: 12/03/1988";
    const a = analyzeCv(extractPasted(text), { field: "healthcare", country: "GB", fileType: "text" });
    expect(a.findings.some((f) => f.id === "R-C01")).toBe(true);
  });

  it("keeps privacy advice without changing the score or displacing top fixes", () => {
    const run = (text: string) => analyzeCv(extractPasted(text), { field: "healthcare", country: "GB", fileType: "text" });
    const base = run(CLEAN_EN);
    const personal = run(CLEAN_EN + "\nDate of birth: 12/03/1988\nMarital status: Married\nCPF: 123.456.789-09");
    expect(personal.score).toBe(base.score);
    expect(personal.top3).toEqual(base.top3);
    expect(personal.regional).toEqual(expect.arrayContaining(["R-C03", "R-C04", "R-C05"]));
  });

  it("does not treat a career break as inconsistent date formatting", () => {
    const text = CLEAN_EN.replace("2016 - 2022", "2010 - 2012") + "\n";
    const out = runRules({ extract: extractPasted(text), field: "healthcare", cvLanguage: "en", fileType: "text" });
    expect(out.findings.some((f) => f.id === "R-B03")).toBe(false);
  });

  it("does not infer remote or AI experience from tools or generic evaluation", () => {
    const out = runRules({ extract: extractPasted("Skills\nNotion, Slack, evaluation, testing"), field: "creative_media", cvLanguage: "en", fileType: "text" });
    expect(out.signals.remote).toBe(false);
    expect(out.signals.ai).toBe(false);
  });

  it("discloses insufficient evidence and unavailable layout checks", () => {
    const a = analyzeCv(extractPasted("Experience\n- Reviewed notes for the clinical team"), { field: "healthcare", country: "GB", fileType: "text" });
    expect(a.version).toBe(3);
    expect(a.assessment).toMatchObject({ extraction: "text_only", impact: "insufficient" });
    expect(a.findings.some((f) => f.id === "R-D01")).toBe(false);
    expect(isFormatCheckEvaluated("columns", a)).toBe(false);
    expect(isFormatCheckEvaluated("contact", a)).toBe(true);
  });

  it("honours category caps when calculating points a fix would recover", () => {
    const score = scoreFindings({ findings: [
      { id: "a", category: "A", severity: "critical", penalty: 25 },
      { id: "b", category: "A", severity: "critical", penalty: 10 },
    ], signals: { remote: false, expert: false, ai: false, english: false, availability: false, samples: false }, flags: [], stats: {} }, "GB");
    expect(recoveredPoints(score, ["b"])).toBe(0);
    expect(recoveredPoints(score, ["a", "b"])).toBe(20);
  });

  it("never appends invented metric examples or promotes an assistant to owner", () => {
    expect(rewriteBullet("Helped with writing release notes for 3 teams", "en")).toBe("Helped write release notes for 3 teams.");
    expect(rewriteBullet("Responsible for quality checks", "en")).toBeNull();
    expect(rewriteBullet("Assess interfaces against documented usability criteria", "en")).toBeNull();
    expect(rewriteBullet("Reviewed notes for the clinical team…", "en")).toBeNull();
  });
});

describe("evidence across professions", () => {
  const cases: [string, string][] = [
    ["accounting", "Processed 80 invoices per day for 12 suppliers."],
    ["teaching", "Taught 30 students per class across three year groups."],
    ["translation", "Translated 12,000 words per week for legal clients."],
    ["logistics", "Packed 200 orders per shift in a busy warehouse."],
    ["catering", "Served 200 meals per shift during peak season."],
    ["engineering", "Maintained 99.9% uptime for the booking service."],
    ["research", "Published 8 scientific papers on soil chemistry."],
    ["agriculture", "Managed 120 hectares of mixed crops."],
    ["spanish weekly volume", "Gestioné unas 40 consultas a la semana en el equipo."],
    ["portuguese total", "Revi cerca de 1.000 avaliações no total para a equipa."],
    ["design in a free unit", "Reviewed about 1,000 outputs per month for the model team."],
  ];
  for (const [name, text] of cases) it(`recognises scale in ${name}`, () => expect(bulletEvidence(text).supported).toBe(true));
  it("does not count a version, a date or an id as evidence", () => {
    expect(bulletEvidence("Worked on version 2 of the platform in 2021 for ticket 4521.").supported).toBe(false);
  });
});
