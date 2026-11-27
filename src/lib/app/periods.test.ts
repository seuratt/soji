import { describe, expect, it } from "vitest";
import { accountMonth, accountYear, monthRange, yearRange } from "./periods";

describe("money periods (APP-524)", () => {
  it("uses the account's calendar month at the month boundary", () => {
    // 00:30 on 1 Dec in Lisbon (= 00:30 UTC) is December; the same instant in New York (UTC−5) is still November.
    const now = new Date("2026-12-01T00:30:00Z");
    expect(accountMonth("Europe/Lisbon", now)).toBe("2026-12");
    expect(accountMonth("America/New_York", now)).toBe("2026-11");
    // 00:30 on 1 Dec in New York (= 05:30 UTC) is December there.
    expect(accountMonth("America/New_York", new Date("2026-12-01T05:30:00Z"))).toBe("2026-12");
  });
  it("uses the account's calendar year at new year", () => {
    const now = new Date("2027-01-01T03:00:00Z");
    expect(accountYear("Europe/Lisbon", now)).toBe(2027);
    expect(accountYear("America/Los_Angeles", now)).toBe(2026);
  });
  it("turns a month or year into date ranges on stored days", () => {
    expect(monthRange("2026-12")).toEqual({ from: new Date("2026-12-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") });
    expect(monthRange("2026-02").to).toEqual(new Date("2026-03-01T00:00:00Z"));
    expect(yearRange(2026)).toEqual({ from: new Date("2026-01-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") });
  });
});
