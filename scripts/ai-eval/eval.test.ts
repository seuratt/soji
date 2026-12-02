import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contactProblem } from "../ai-worker/privacy";
import { buildCases, loadSnapshot } from "./cases";
import { estimateRun } from "./estimate";
import { caseRequest, chatText } from "./export-prompts";
import { FIXTURES, OWNER_SLOT } from "./fixtures";
import { gradeAnswers } from "./grade-answers";
import { ruleCheck } from "./grade";

/** APP-560 · the eval set. Owner rule (02/12): no API call anywhere — prompts go to the Lead's chat, answers come back as JSON. */
describe("AI eval set (APP-560)", () => {
  const snap = loadSnapshot();
  const cases = buildCases(snap);

  it("15–20 fictional CVs across areas and PT/EN/ES, each with 2–3 real roles from the local snapshot", () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(15);
    expect(FIXTURES.length).toBeLessThanOrEqual(20);
    expect(new Set(FIXTURES.map((f) => f.area)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(FIXTURES.map((f) => f.docLanguage))).toEqual(new Set(["pt", "en", "es"]));
    for (const f of FIXTURES) {
      expect(f.jobs.length).toBeGreaterThanOrEqual(2);
      expect(f.jobs.length).toBeLessThanOrEqual(3);
      for (const j of f.jobs) expect(snap[j], `${f.id} → ${j}`).toBeTruthy();
    }
  });

  it("fixtures carry no contacts; the owner's CV is only an empty slot", () => {
    for (const c of cases) expect(contactProblem(c.item), c.id).toBeNull();
    expect(OWNER_SLOT.cv).toBeNull();
  });

  it("exported prompts are exactly what the worker would send (models, frozen system, data, schema)", () => {
    const full = caseRequest(cases.find((c) => c.mode === "full")!);
    expect(full.model).toBe("claude-opus-5-5");
    expect(full.effort).toBe("medium");
    expect(full.user).toContain('"mode":"full"');
    expect((full.outputSchema as { properties: Record<string, unknown> }).properties.gaps).toBeTruthy();
    expect(caseRequest(cases.find((c) => c.mode === "letter")!).model).toBe("claude-sonnet-5-5");
    expect(chatText(cases[0]!)).toContain(`scripts/ai-eval/answers/${cases[0]!.id}.json`);
  });

  it("rule checks: clichés, message length, letter shape, gaps", () => {
    const base = { headline: "", summary: "", bullets: [], gaps: [{ requirement: "SQL", why: "Asked, not shown.", question: "Have you used SQL?" }] };
    expect(ruleCheck("message", { ...base, message: "I am passionate and dynamic." }).cliches).toEqual(["passionate", "dynamic"]);
    expect(ruleCheck("message", { ...base, message: "word ".repeat(150) }).lengthOk).toBe(false);
    expect(ruleCheck("letter", { ...base, message: ["para one " + "x ".repeat(80), "para two " + "y ".repeat(80), "para three " + "z ".repeat(80)].join("\n\n") }).lengthOk).toBe(true);
    expect(ruleCheck("message", { ...base, gaps: [{ requirement: "SQL" }], message: "ok" }).gapsOk).toBe(false);
  });

  it("grades chat answers with the server validator: a faithful answer passes, an invented number is caught", () => {
    const c = cases.find((x) => x.mode === "message")!;
    const faithful = { ...c.source, bullets: c.source.experience.map((e) => e.bullets), message: `I would like to apply for ${c.item.job.title}. My work as ${c.source.experience[0]!.title} fits it.`, notes: [], gaps: [], injectionSuspected: false };
    const invented = { ...faithful, message: `${faithful.message} I raised quality by 47%.` };
    const res = gradeAnswers(cases, { [c.id]: faithful, "nope__x__message": faithful });
    expect(res.summary).toMatchObject({ answers: 2, accepted: 1, rejected: 0, unreadable: 1 });
    const bad = gradeAnswers(cases, { [c.id]: invented });
    expect(bad.summary.rejected).toBe(1);
    expect(bad.rows[0]!.grade!.issues).toContain("message_number");
  });

  it("answers saved in scripts/ai-eval/answers (if any) all pass the server validator", () => {
    const dir = path.join(__dirname, "answers");
    let files: string[] = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    } catch {
      files = [];
    }
    if (!files.length) return;
    const answers = Object.fromEntries(files.map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(path.join(dir, f), "utf8"))]));
    expect(gradeAnswers(cases, answers).summary.rejected).toBe(0);
  });

  it("production cost per preparation is estimated offline from the real prompts", () => {
    const r = estimateRun(cases);
    expect(r.usd / r.cases).toBeGreaterThan(0.005);
    expect(r.usd / r.cases).toBeLessThan(0.5);
  });

  it("nothing in the eval can call the API (no SDK client, no key)", () => {
    for (const f of readdirSync(__dirname).filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts"))) {
      const src = readFileSync(path.join(__dirname, f), "utf8");
      expect(src, f).not.toMatch(/anthropicClient|new Anthropic|ANTHROPIC_API_KEY|@anthropic-ai\/sdk"/);
    }
  });
});
