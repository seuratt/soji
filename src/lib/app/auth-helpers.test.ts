import { describe, expect, it } from "vitest";
import { safeNext } from "./auth-helpers";

describe("safeNext (open-redirect guard)", () => {
  it("accepts app paths", () => {
    for (const ok of ["/app", "/app/", "/app/jobs", "/pt/app/matches?week=2026-11-10", "/es/app#x"]) expect(safeNext(ok)).toBe(ok);
  });
  it("rejects anything else", () => {
    for (const bad of ["", "https://evil.test/app", "//evil.test/app", "/\\evil.test", "/apply", "/fr/app", "/app//evil", "/jobs", "javascript:alert(1)", "/app\\..\\x", "/app jobs"]) {
      expect(safeNext(bad)).toBeNull();
    }
    expect(safeNext(null)).toBeNull();
  });
});
