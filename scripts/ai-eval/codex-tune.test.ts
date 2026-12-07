import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadSnapshot } from "./cases";
import { CODEX_FIXTURES } from "./codex-fixtures";
import { buildTuneCases } from "./codex-tune";

/** Codex tuning harness · the case set only (nothing is run: no Codex login, never the Anthropic API). */
describe("codex-tune harness (offline)", () => {
  it("8 fictitious CVs in PT and EN, every paired role is in the snapshot", () => {
    const snap = loadSnapshot();
    expect(CODEX_FIXTURES).toHaveLength(8);
    expect(new Set(CODEX_FIXTURES.map((f) => f.docLanguage))).toEqual(new Set(["pt", "en"]));
    for (const f of CODEX_FIXTURES) for (const j of f.jobs) expect(snap[j], `${f.id} → ${j}`).toBeDefined();
    for (const a of ["ai-trainer", "designer", "support", "developer", "translator", "medical"]) expect(CODEX_FIXTURES.some((f) => f.area === a)).toBe(true);
  });

  it("builds job-prep, message, letter, review and language cases", () => {
    const cases = buildTuneCases(["JOB_PREP", "MESSAGE", "LETTER", "REVIEW", "LANGUAGE"]);
    const by = (k: string) => cases.filter((c) => c.kind === k).length;
    expect(by("JOB_PREP")).toBe(CODEX_FIXTURES.reduce((n, f) => n + f.jobs.length, 0));
    expect(by("MESSAGE")).toBe(8);
    expect(by("LETTER")).toBe(8);
    expect(by("REVIEW")).toBe(8);
    expect(by("LANGUAGE")).toBe(8);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  it("never reaches the Anthropic API: no Anthropic client or SDK value import in the harness", () => {
    const src = readFileSync(path.join(__dirname, "codex-tune.ts"), "utf8");
    expect(src).not.toMatch(/anthropicClient|from "\.\.\/ai-worker\/model"|from "\.\.\/ai-worker\/config"|from "\.\.\/ai-worker\/router"|^import Anthropic/m);
    expect(src).toMatch(/codex-config/);
  });

  it("worker QA 5: exits 2 without an explicit CODEX_BIN and ignores CODEX_SOCKET", () => {
    const src = readFileSync(path.join(__dirname, "codex-tune.ts"), "utf8");
    expect(src).toMatch(/if \(!process\.env\.CODEX_BIN\?\.trim\(\)\) \{[^}]*process\.exit\(2\)/);
    expect(src).toMatch(/loadCodexConfig\(process\.env\), socket: ""/);
  });
});
