import { describe, expect, it } from "vitest";
import { analyzeCv } from "./analyze";
import { extractFile, extractPasted, ExtractError, sniffType } from "./extract";
import { detectLanguage } from "./lang";
import { buildReport, CHECKS } from "./report";
import { engineBrief } from "./queue";
import { readFileSync } from "node:fs";
import { QUALITY_CATEGORIES } from "./score";
import * as T from "./__fixtures__/texts";
import { makeBlankPdf, makeDocx, makeTextPdf } from "./__fixtures__/files";

const run = (text: string, field: Parameters<typeof analyzeCv>[1]["field"] = "healthcare", country = "BR") =>
  analyzeCv(extractPasted(text), { field, country, fileType: "text" });
const ids = (r: ReturnType<typeof run>) => r.findings.map((f) => f.id);

describe("date and verb rules", () => {
  const exp = (lines: string) => `Alex Morgan\nalex@example.com\n\nEXPERIENCE\n${lines}\n\nEDUCATION\nBSc Biology\n\nSKILLS\nResearch`;
  it("flags a range that ends before it starts", () => {
    const r = run(exp("Acme Ltd\nJan 2022 - Jan 2019\n- Reviewed 20 reports per week for the clinical team and wrote the monthly summary.\n- Wrote guides used by 12 reviewers across the company.\n- Trained 8 new reviewers on the scoring rubric."));
    expect(ids(r)).toContain("R-B05");
  });
  it("does not flag an ordinary range", () => {
    const r = run(exp("Acme Ltd\nJan 2019 - Jan 2022\n- Reviewed 20 reports per week for the clinical team and wrote the monthly summary.\n- Wrote guides used by 12 reviewers across the company.\n- Trained 8 new reviewers on the scoring rubric."));
    expect(ids(r)).not.toContain("R-B05");
  });
  it("flags one verb used four times or more", () => {
    const b = Array.from({ length: 6 }, (_, i) => `- Managed the weekly review of ${i + 2} clinical reports and managed the follow-up with the writers for the team.`).join("\n");
    const r = run(exp(`Acme Ltd\nJan 2019 - Jan 2022\n${b}`));
    expect(ids(r)).toContain("R-D06");
  });
});

describe("rules", () => {
  it("scores a clean English CV high with no critical finding", () => {
    const r = run(T.CLEAN_EN, "healthcare", "GB");
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.findings.filter((f) => f.severity === "critical")).toEqual([]);
    expect(r.signals.ai).toBe(true);
    expect(r.signals.availability).toBe(true);
    expect(r.signals.english).toBe(true);
    expect(ids(r)).not.toContain("R-D01");
    expect(ids(r)).not.toContain("R-C03");
  });

  it("flags photo text, birth date, marital status, CPF, weak verbs and Portuguese in a PT CV", () => {
    const r = run(T.PT_PHOTO_CPF);
    expect(r.cvLanguage).toBe("pt");
    for (const id of ["R-C03", "R-C04", "R-C05", "R-D02", "R-F01"]) expect(ids(r)).toContain(id);
    expect(r.findings.find((f) => f.id === "R-C05")?.severity).toBe("critical");
    expect(r.findings.find((f) => f.id === "R-C05")?.advisory).toBe(true);
  });

  it("flags marital status and birth date in a Spanish CV", () => {
    const r = run(T.ES_MARITAL, "legal", "ES");
    expect(r.cvLanguage).toBe("es");
    expect(ids(r)).toEqual(expect.arrayContaining(["R-C03", "R-C04", "R-F01"]));
  });

  it("flags India-style declaration, objective, father's name and Aadhaar", () => {
    const r = run(T.INDIA_DECLARATION, "writing_editing", "IN");
    expect(ids(r)).toEqual(expect.arrayContaining(["R-C03", "R-C04", "R-C05", "R-C07"]));
  });

  it("keeps one regional warning in the top 3 outside English-language markets", () => {
    const r = run(T.INDIA_DECLARATION, "writing_editing", "IN");
    expect(r.top3).toHaveLength(3);
    expect(r.top3.some((id) => r.regional.includes(id))).toBe(true);
  });

  it("requests review when bullets lack contextual evidence", () => {
    const r = run(T.NO_NUMBERS, "other_expert", "US");
    expect(r.findings.find((f) => f.id === "R-D01")?.severity).toBe("warning");
    expect(ids(r)).toContain("R-D02");
  });

  it("detects ascending date order", () => {
    expect(ids(run(T.REVERSED_DATES, "other_expert", "US"))).toContain("R-B02");
    expect(ids(run(T.CLEAN_EN, "healthcare", "GB"))).not.toContain("R-B02");
  });

  it("flags short CVs and missing sections", () => {
    const r = run(T.TOO_SHORT.repeat(1) + " ".repeat(200) + "x", "other_expert", "US");
    expect(ids(r)).toEqual(expect.arrayContaining(["R-A04", "R-B01"]));
  });

  it("marks prompt injection text", () => {
    expect(run(T.INJECTION).flags).toContain("injection_suspected");
    expect(run(T.CLEAN_EN).flags).not.toContain("injection_suspected");
  });

  it("handles Hindi text", () => {
    expect(detectLanguage(T.HINDI)).toBe("hi");
    expect(ids(run(T.HINDI, "writing_editing", "IN"))).toContain("R-F01");
  });

  it("keeps the score between 0 and 100 and each category within its maximum", () => {
    for (const t of Object.values(T)) {
      const r = run(t);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      for (const c of Object.values(r.categories)) expect(c.score).toBeLessThanOrEqual(c.max);
    }
  });

  it("flags many invisible characters as hidden text", () => {
    const hidden = T.CLEAN_EN + "​".repeat(30);
    expect(extractPasted(hidden).flags).toContain("hidden_text_suspected");
    expect(extractPasted(hidden).text).not.toMatch(/​/);
  });
});

describe("extraction", () => {
  it("reads a text PDF", async () => {
    const { type, result } = await extractFile(await makeTextPdf(T.CLEAN_EN));
    expect(type).toBe("pdf");
    expect(result.text).toContain("Clinical Reviewer");
    expect(result.hasTextLayer).toBe(true);
    expect(result.pages).toBe(1);
  });

  it("flags a PDF with no text layer", async () => {
    const { result } = await extractFile(await makeBlankPdf());
    expect(result.hasTextLayer).toBe(false);
    expect(result.flags).toContain("scanned_pdf");
  });

  it("reads a DOCX and rejects macros", async () => {
    const { type, result } = await extractFile(makeDocx(T.CLEAN_EN));
    expect(type).toBe("docx");
    expect(result.text).toContain("Staff Nurse");
    await expect(extractFile(makeDocx(T.CLEAN_EN, { macro: true }))).rejects.toMatchObject({ code: "invalid_file_type" });
  });

  it("rejects files by content, not by name", async () => {
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04]);
    await expect(extractFile(exe)).rejects.toBeInstanceOf(ExtractError);
    expect(sniffType(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3, 4]))).toBe("ole");
  });

  it("does not crash on a corrupted PDF", async () => {
    const bad = new Uint8Array([...new TextEncoder().encode("%PDF-1.4\n"), ...new Uint8Array(200).fill(7)]);
    await expect(extractFile(bad)).rejects.toMatchObject({ code: "file_unreadable" });
  });
});

import { weakestBullet } from "./teaser";
import { redact } from "./redact";

describe("teaser", () => {
  it("picks the person's own weak bullet and redacts contact details", () => {
    const t = weakestBullet(T.NO_NUMBERS);
    expect(t).not.toBeNull();
    expect(t!.noNumber).toBe(true);
    expect(redact("write to a@b.co or +44 7700 900123 https://x.com/y")).not.toMatch(/@|7700|https/);
  });
  it("returns nothing when no bullet is eligible", () => {
    expect(weakestBullet(T.CLEAN_EN)).toBeNull();
    expect(weakestBullet(null)).toBeNull();
  });
});

describe("gradeBullets", async () => {
  const { gradeBullets } = await import("./bullets");
  it("marks which parts of verb + task + result each bullet has", () => {
    const g = gradeBullets("Experience\n- Reviewed 300 clinical notes per week against a medical-accuracy rubric\n- Responsible for managing social media accounts for the company brand\n- Led a team of reviewers across several projects");
    expect(g.total).toBe(3);
    expect(g.rows[0]).toMatchObject({ verb: true, task: true, result: true });
    expect(g.rows[1]).toMatchObject({ verb: false, result: false });
    expect(g.rows[2]).toMatchObject({ verb: true, task: true, result: false });
    expect(g.complete).toBe(1);
  });
  it("returns nothing for empty text", () => {
    expect(gradeBullets(null)).toEqual({ rows: [], total: 0, complete: 0 });
  });
});

describe("free After rewrite", () => {
  it("turns a duty phrase into an action and never invents a number", async () => {
    const { rewriteBullet } = await import("./teaser");
    expect(rewriteBullet("Responsible for reviewing clinical notes and helping with quality checks", "en")).toBe(
      "Reviewed clinical notes and helped with quality checks.",
    );
    expect(rewriteBullet("Responsible for quality checks", "en")).toBeNull();
    expect(rewriteBullet("Helped with writing release notes for 3 teams", "en")).toBe("Helped write release notes for 3 teams.");
    expect(rewriteBullet("Responsible for helping with quality checks", "en")).toBeNull();
    expect(rewriteBullet("Responsável por rever notas", "pt")).toBeNull();
  });
  it("joins a bullet that wraps onto the next line and skips project headings", async () => {
    const { parse } = await import("./rules");
    const p = parse("Experience\n- Reviewed 40 model answers per day, directly informing how AI is\ntrained on medical questions\n- Criminal investigation digitalization program — Analyst, 2021\n- Built a rubric used by 12 reviewers\n- Wrote 30 guides");
    expect(p.bullets[0]).toBe("Reviewed 40 model answers per day, directly informing how AI is trained on medical questions");
    expect(p.bullets.some((b) => b.startsWith("Criminal"))).toBe(false);
  });
});

describe("file rules and the grouped report", () => {
  const ex = () => extractPasted(T.CLEAN_EN.padEnd(220, " "));
  const go = (o: { fileName?: string | null; fileSize?: number | null; fileType?: "pdf" | "text" } = {}) => analyzeCv(ex(), { field: "healthcare", country: "GB", fileType: o.fileType ?? "pdf", fileName: o.fileName, fileSize: o.fileSize });

  it("flags a generic or versioned file name, but never as a deduction", () => {
    const a = go({ fileName: "CV_final_v2 (1).pdf" });
    const f = a.findings.find((x) => x.id === "R-A07");
    expect(f?.advisory).toBe(true);
    expect(go({ fileName: "Alex_Morgan_Nurse_2026.pdf" }).findings.some((x) => x.id === "R-A07")).toBe(false);
  });

  it("flags a file over 2 MB", () => {
    expect(go({ fileSize: 3_400_000 }).findings.some((x) => x.id === "R-A08")).toBe(true);
    expect(go({ fileSize: 400_000 }).findings.some((x) => x.id === "R-A08")).toBe(false);
  });

});

describe("one ledger for the score and the report", () => {
  const build = (text: string, o: { goal?: "ai_training" | "remote_general" | null; fileType?: "pdf" | "text"; fileName?: string | null; typos?: { words: string[]; count: number } | null } = {}) => {
    const a = analyzeCv(extractPasted(text.padEnd(220, " ")), { field: "healthcare", country: "GB", fileType: o.fileType ?? "text", fileName: o.fileName, goal: o.goal, typos: o.typos });
    return { a, report: buildReport({ analysis: a, text, fileType: o.fileType ?? "text", fileName: o.fileName ?? null }) };
  };

  it("makes the quality score exactly 100 minus the points listed", () => {
    for (const t of [T.CLEAN_EN, T.CLEAN_EN.replace(/\d+/g, "x")]) {
      const { a } = build(t, { goal: "ai_training" });
      const lost = (a.ledger ?? []).filter((l) => QUALITY_CATEGORIES.includes(l.category)).reduce((n, l) => n + l.effective, 0);
      expect(a.score).toBe(100 - lost);
      for (const l of a.ledger ?? []) expect(Number.isInteger(l.effective)).toBe(true);
    }
  });

  it("shows every scored finding in the report with its points, once", () => {
    const { a, report } = build(T.CLEAN_EN.replace(/\d+/g, "x"), { goal: "ai_training" });
    const shown = report.groups.flatMap((g) => g.checks.flatMap((c) => c.findings.map((v) => v.finding.id)));
    for (const l of a.ledger ?? []) expect(shown.filter((id) => id === l.id)).toHaveLength(1);
    const listed = report.groups.filter((g) => g.id !== "fit").reduce((n, g) => n + g.deducted, 0);
    expect(listed).toBe(100 - a.score);
  });

  it("maps every rule to exactly one check", () => {
    const src = readFileSync(new URL("./rules.ts", import.meta.url), "utf8");
    const ids = [...new Set([...src.matchAll(/add\("(R-[A-Z]\d+)"/g)].map((m) => m[1]))];
    for (const id of ids) expect(CHECKS.filter((c) => c.rules.includes(id)), id).toHaveLength(1);
  });

  it("never shows a check that did not run as ok", () => {
    const { report } = build(T.CLEAN_EN, { goal: null });
    const state = (g: string, c: string) => report.groups.find((x) => x.id === g)!.checks.find((x) => x.id === c)!.state;
    expect(state("fit", "remote")).toBe("notEvaluated");
    expect(state("language", "spelling")).toBe("notEvaluated");
    expect(state("format", "filename")).toBe("notEvaluated");
    expect(report.groups.find((g) => g.id === "fit")!.score).toBeNull();
    expect(build(T.CLEAN_EN, { goal: "remote_general", typos: { words: [], count: 0 } }).report.groups.find((g) => g.id === "language")!.checks.find((c) => c.id === "spelling")!.state).toBe("ok");
  });

  it("applies the fit checks to the person's goal", () => {
    const text = "Alex Morgan\nalex@example.com\n\nEXPERIENCE\nAcme\nJan 2019 - Jan 2022\n- Taught 30 students per class and wrote the yearly plan for the department.\n- Trained 4 new teachers on the marking scheme used by the school.\n- Reviewed 12 lesson plans per month for the team.\n\nEDUCATION\nBEd\n\nSKILLS\nTeaching";
    expect(build(text, { goal: "remote_general" }).a.findings.some((f) => f.id === "R-E03")).toBe(false);
    expect(build(text, { goal: "ai_training" }).a.findings.some((f) => f.id === "R-E03")).toBe(true);
    expect(build(text, { goal: null }).a.findings.some((f) => f.category === "E")).toBe(false);
  });

  it("does not report a missing summary when it is written as a wrapped paragraph without a heading", () => {
    const text = "Pedro Serra\nProduct Designer · Design Lead\npedro@example.com | Portfolio: example.com\n\nProduct Designer, Design Lead and Product Manager with 4+ years designing\nplatforms used by millions of people across government and consumer sectors,\nwith hands-on product management, roadmap ownership and backlog work,\nand an active practice evaluating AI-generated design outputs.\n\nEXPERIENCE\nAcme\n- Built things for 10 teams.";
    expect(build(text).a.findings.some((f) => f.id === "R-B04")).toBe(false);
  });

  it("charges one finding, not one per bullet", () => {
    const bullets = Array.from({ length: 18 }, (_, i) => `- Worked with the team on project number ${i} for the department and its clients.`).join("\n");
    const text = `Alex Morgan\nalex@example.com\n\nEXPERIENCE\nAcme\nJan 2019 - Jan 2022\n${bullets}\n\nEDUCATION\nBSc\n\nSKILLS\nResearch`;
    const { a } = build(text);
    expect(a.findings.filter((f) => f.id === "R-D01")).toHaveLength(1);
    expect((a.ledger ?? []).filter((l) => l.id === "R-D01")).toHaveLength(1);
  });
});

describe("the brief the analyst gets from the checker", () => {
  const weak = T.CLEAN_EN.replace(/\d+/g, "x");
  const row = () => {
    const a = analyzeCv(extractPasted(weak.padEnd(220, " ")), { field: "healthcare", country: "GB", fileType: "text", goal: "ai_training" });
    return { a, row: { ruleResult: a, extractedText: weak, extractMeta: { fileType: "text" } } };
  };

  it("lists every scored finding with its points, and what passed and what was not evaluated", () => {
    const { a, row: r } = row();
    const b = engineBrief(r)!;
    expect(b.quality).toBe(a.score);
    for (const l of a.ledger ?? []) {
      const f = b.findings.find((x) => x.id === l.id)!;
      expect(f.points).toBe(l.effective);
      expect(f.scored).toBe(true);
      expect(f.title.length).toBeGreaterThan(3);
    }
    expect(b.passed.length).toBeGreaterThan(0);
    expect(b.notEvaluated).toContain("File name");
  });

  it("gives no brief for results from before checklist v3 or without text", () => {
    const { a } = row();
    expect(engineBrief({ ruleResult: { ...a, version: 2 }, extractedText: weak, extractMeta: null })).toBeNull();
    expect(engineBrief({ ruleResult: a, extractedText: null, extractMeta: null })).toBeNull();
  });
});
