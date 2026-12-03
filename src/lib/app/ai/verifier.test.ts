import { describe, expect, it } from "vitest";
import { applyVerification, verifierIssues, verifierReasons } from "./verifier";

/** APP-556 round 9 · the server's verifier policy (pure). No model involved. */
describe("applyVerification", () => {
  const item = (category: string, text = "x") => ({ text, category, reason: "not in the source" });

  it("no verdict (older executor / in-app) → nothing added", () => {
    expect(applyVerification(undefined)).toEqual({ reject: [], flags: [] });
    expect(applyVerification(null)).toEqual({ reject: [], flags: [] });
  });
  it("skipped (switch off on the worker) → nothing added", () => {
    expect(applyVerification({ status: "skipped" })).toEqual({ reject: [], flags: [] });
  });
  it("clean → nothing", () => {
    expect(applyVerification({ status: "ok", model: "claude-haiku-5-5", unsupported: [] })).toEqual({ reject: [], flags: [] });
  });
  it("every HARD category rejects; `other` is a soft flag with reason verifier", () => {
    for (const c of ["employer", "school", "credential", "tool", "skill", "number", "date", "language", "seniority", "leadership"]) {
      expect(applyVerification({ status: "ok", unsupported: [item(c)] }).reject).toHaveLength(1);
    }
    expect(applyVerification({ status: "ok", unsupported: [item("other", "passionate")] })).toEqual({ reject: [], flags: [{ text: "passionate", reason: "verifier" }] });
  });
  it("mixed: rejects the hard ones and keeps the soft ones", () => {
    const v = applyVerification({ status: "ok", unsupported: [item("leadership", "Led 12 people"), item("other", "tone"), item("number", "40%")] });
    expect(v.reject.map((r) => r.text)).toEqual(["Led 12 people", "40%"]);
    expect(v.flags).toEqual([{ text: "tone", reason: "verifier" }]);
    expect(verifierIssues(v.reject)).toEqual(["verifier_leadership", "verifier_number"]);
    expect(verifierReasons(v.reject)[0]).toBe('leadership: "Led 12 people" (not in the source)');
  });
  it("outage (error) → deterministic verdict stands plus a not verified flag; never a rejection", () => {
    expect(applyVerification({ status: "error", reason: "api_529" })).toEqual({ reject: [], flags: [{ text: "not verified", reason: "not_verified" }] });
  });
  it("unreadable verdict (bad shape, unknown category, too many items) → not verified, never a rejection", () => {
    for (const raw of [{ status: "ok" }, { status: "ok", unsupported: [item("salary")] }, { status: "ok", unsupported: Array.from({ length: 31 }, () => item("number")) }, "yes", 42]) {
      expect(applyVerification(raw)).toEqual({ reject: [], flags: [{ text: "not verified", reason: "not_verified" }] });
    }
  });
});
