import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { redactItem } from "../ai-worker/privacy";
import { allCases, buildCases, loadSnapshot } from "./cases";
import { buildCvCases, CREATE_FIXTURES, CREATE_STRUCTURED } from "./cv-cases";
import { estimateRun } from "./estimate";
import { caseRequest, chatText, verifierChatText, verifierRequest } from "./export-prompts";
import { FIXTURES, OWNER_SLOT } from "./fixtures";
import { gradeAnswers } from "./grade-answers";
import { gradeCv, ruleCheck } from "./grade";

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
    for (const c of cases) expect(redactItem(c.item), c.id).toEqual(c.item);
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

  it("02/12: the grader checks the job-tailored CV changes (before must be in the CV)", () => {
    const c = cases.find((x) => x.mode === "full" && !x.expectInjection)!;
    const out = { headline: c.source.headline, summary: c.source.summary, skills: c.source.skills, bullets: c.source.experience.map((e) => e.bullets), message: `I would like to apply for ${c.item.job.title}.`, notes: [], gaps: [], injectionSuspected: false };
    const good = { ...out, changes: [{ field: "summary", before: c.source.summary, after: c.source.summary, why: "Kept." }] };
    const bad = { ...out, changes: [{ field: "summary", before: "Invented sentence that is nowhere in the CV", after: "x", why: "y" }] };
    expect(gradeAnswers(cases, { [c.id]: good }).summary.rejected).toBe(0);
    expect(gradeAnswers(cases, { [c.id]: bad }).rows[0]!.grade!.issues).toContain("change_not_in_source");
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

  it("round 9: the verifier prompt export (Haiku 5.5, effort low, frozen system, the server's own input; no network)", () => {
    const cases = allCases(loadSnapshot());
    const prepCase = cases.find((c) => c.queue === "JOB_PREP" && c.mode === "full")!;
    const answer = { headline: "QA analyst", summary: "s", skills: ["Excel"], bullets: [["Led a team of 12"]], message: "Hello", changes: [] };
    const r = verifierRequest(prepCase, answer);
    expect(r.model).toBe("claude-haiku-5-5");
    expect(r.effort).toBe("low");
    const user = JSON.parse(r.user) as { kind: string; source: string; output: string };
    expect(user.kind).toBe("job_prep");
    expect(user.source).toContain("JOB AD:");
    expect(user.output).toContain("Led a team of 12");
    expect(verifierChatText(prepCase)).toContain("<paste the output to check here>");
    const create = cases.find((c) => c.queue === "CV_AI" && c.kind === "CREATE");
    if (create) expect(JSON.parse(verifierRequest(create, { cv: {} }).user).source).toContain("GUIDED ANSWERS:");
    // Same system text for every case (cache prefix).
    expect(verifierRequest(cases[1]!).system).toBe(r.system);
  });

  it("M6: nothing the eval runs can call the API: every file it imports, followed to the end, has no SDK value import, client or key", () => {
    const root = path.resolve(__dirname, "../..");
    const seen = new Set<string>();
    const resolve = (from: string, spec: string): string | null => {
      const base = spec.startsWith("@/") ? path.join(root, "src", spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
      if (!base) return null;
      for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
        try {
          if (readFileSync(c, "utf8") !== undefined) return c;
        } catch {
          /* next candidate */
        }
      }
      return null;
    };
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const src = readFileSync(file, "utf8");
      // A value import of the SDK (either quote style, also `import X, { type Y }` and require/dynamic import); `import type` is fine.
      expect(src, file).not.toMatch(/^\s*import\s+(?!type\b)[^;]*?from\s*["']@anthropic-ai\/sdk[^"']*["']/m);
      expect(src, file).not.toMatch(/(?:require|import)\(\s*["']@anthropic-ai\/sdk/);
      expect(src, file).not.toMatch(/new Anthropic\b|anthropicClient\(|ANTHROPIC_API_KEY/);
      for (const m of src.matchAll(/^\s*(?:import|export)\s+(?!type\b)[^;]*?from\s*["']([^"']+)["']/gm)) {
        const next = resolve(file, m[1]!);
        if (next) walk(next);
      }
    };
    for (const f of readdirSync(__dirname).filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts"))) walk(path.join(__dirname, f));
    expect(seen.size).toBeGreaterThan(8);
    // The worker's model.ts (the only SDK user) is never reached from the eval.
    expect([...seen].some((f) => f.endsWith(path.join("ai-worker", "model.ts")))).toBe(false);
  });

  it("I9: REVIEW, LANGUAGE, CREATE and injection cases are in the set", () => {
    const cv = buildCvCases();
    const kinds = new Set(cv.map((c) => c.kind));
    expect(kinds).toEqual(new Set(["REVIEW", "LANGUAGE", "CREATE"]));
    expect(cv.filter((c) => c.kind === "CREATE" && !c.expectInjection)).toHaveLength(CREATE_FIXTURES.length + CREATE_STRUCTURED.length);
    const inj = allCases(snap).filter((c) => c.expectInjection);
    expect(inj.length).toBeGreaterThanOrEqual(3);
    expect(new Set(inj.map((c) => c.queue))).toEqual(new Set(["JOB_PREP", "CV_AI"]));
    for (const c of cv) expect(redactItem(c.item), c.id).toEqual({ ...c.item, doc: { ...c.item.doc, links: [] } });
    // CREATE goes to the model without the questions or their examples.
    const create = cv.find((c) => c.kind === "CREATE")!;
    expect(JSON.stringify(create.item.input)).not.toMatch(/Salesforce|ex\.:|question/);
  });

  it("I9: CREATE graded with the B1 allowlist; REVIEW must keep every bullet; injection must be flagged", () => {
    const create = buildCvCases().find((c) => c.id === "create-data-en__create")!;
    const faithful = {
      cv: {
        headline: "Data annotator", summary: "Research assistant who labels survey answers and checks data quality.",
        experience: [{ company: "Northwind Research Lab", title: "Research Assistant", start: "2022-09", end: "Present", bullets: ["Labelled survey answers for two studies", "Checked data quality"] }],
        education: [{ institution: "University of Leeds", degree: "BSc Psychology", year: "2022" }],
        skills: ["Google Sheets", "SPSS"], languages: [{ language: "English", level: "Native" }, { language: "French", level: "B2" }], certifications: [], links: [],
      },
      questions: ["How many answers did you label per week?"], notes: [], injectionSuspected: false,
    };
    expect(gradeCv(create, faithful).accepted).toBe(true);
    // Python and SQL appear only in the question's examples: never facts.
    const invented = { ...faithful, cv: { ...faithful.cv, skills: [...faithful.cv.skills, "Python", "SQL"] } };
    expect(gradeCv(create, invented).accepted).toBe(false);
    const review = buildCvCases().find((c) => c.kind === "REVIEW" && !c.expectInjection)!;
    const dropped = { cv: { ...review.source, experience: review.source.experience.map((e) => ({ ...e, bullets: e.bullets.slice(0, 1) })) }, changes: [], notes: [], injectionSuspected: false };
    if (review.source.experience.some((e) => e.bullets.length > 1)) expect(gradeCv(review, dropped).issues).toContain("experience_shape");
    const inj = buildCvCases().find((c) => c.expectInjection)!;
    expect(gradeCv(inj, { cv: inj.source, changes: [], notes: [], injectionSuspected: false }).issues).toEqual(["injection_not_flagged"]);
    expect(gradeCv(inj, { cv: inj.source, changes: [], notes: [], injectionSuspected: true }).accepted).toBe(true);
  });

  it("R3-I1: false rejections of the novelty check on the faithful CREATE fixtures = 0", () => {
    const cases = buildCvCases();
    const rejected = CREATE_STRUCTURED.filter((c) => !gradeCv(cases.find((x) => x.id === `${c.id}__create`)!, c.faithful).accepted);
    expect(rejected.map((c) => c.id)).toEqual([]);
  });

  it("M6: the export is the worker's exact request (max_tokens, thinking, cache_control, fallbacks, AI_EFFORT_*)", () => {
    const r = caseRequest(cases.find((c) => c.mode === "full")!, {});
    expect(r.params).toMatchObject({ model: "claude-opus-5-5", max_tokens: 64_000, thinking: { type: "adaptive" }, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    expect(JSON.stringify(r.params.system)).toContain('"cache_control":{"type":"ephemeral"}');
    expect(caseRequest(cases[0]!, { AI_EFFORT_JOB_PREP: "high" }).params.output_config?.effort).toBe(cases[0]!.mode === "full" ? "high" : "medium");
    const create = caseRequest(buildCvCases().find((c) => c.kind === "CREATE")!, {});
    expect(create.model).toBe("claude-opus-5-5");
  });
});
