import { describe, expect, it } from "vitest";
import { taxTotalError } from "./vault-rules";
import { pasteRowDateError } from "./statement";

describe("taxTotalError (APP-532 B QA I1)", () => {
  it("allows up to 100 % and refuses more", () => {
    expect(taxTotalError([{ percent: 60 }, { percent: 40 }])).toBe(false);
    expect(taxTotalError([{ percent: 33.33 }, { percent: 33.33 }, { percent: 33.34 }])).toBe(false);
    expect(taxTotalError([{ percent: 60 }, { percent: 40.01 }])).toBe(true);
  });
});

describe("pasteRowDateError (APP-532 B QA I3)", () => {
  const today = "2026-11-27";
  it("follows the typed-entry rules", () => {
    expect(pasteRowDateError({ date: "2026-11-27", kind: "payment" }, today)).toBeNull();
    expect(pasteRowDateError({ date: "2026-11-30", kind: "payment" }, today)).toBe("date_future_paid");
    expect(pasteRowDateError({ date: "2026-11-28", kind: "execution" }, today)).toBe("date_future");
    expect(pasteRowDateError({ date: "2010-01-01", kind: "qualification" }, today)).toBe("date_too_old");
    expect(pasteRowDateError({ date: "2026-11-01", kind: "execution" }, today)).toBeNull();
  });
});
