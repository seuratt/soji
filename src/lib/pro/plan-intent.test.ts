import { describe, expect, it } from "vitest";
import { parsePlanIntent } from "./plan-intent";

describe("parsePlanIntent", () => {
  it("reads the yearly and monthly spellings", () => {
    expect(parsePlanIntent("yearly")).toBe("year");
    expect(parsePlanIntent(" Annual ")).toBe("year");
    expect(parsePlanIntent("year")).toBe("year");
    expect(parsePlanIntent("monthly")).toBe("month");
    expect(parsePlanIntent("month")).toBe("month");
  });
  it("ignores anything else", () => {
    for (const v of [undefined, null, "", "weekly", ["yearly"], 1]) expect(parsePlanIntent(v)).toBeNull();
  });
});
