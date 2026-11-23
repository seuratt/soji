import { describe, expect, it } from "vitest";
import { addDays, monthGrid, todayIn } from "./calendar";

describe("monthGrid", () => {
  it("November 2026 starts on Sunday: Monday-first grid opens with 26 Oct", () => {
    const g = monthGrid(2026, 10);
    expect(g).toHaveLength(42);
    expect(g[0]).toEqual({ iso: "2026-10-26", day: 26, inMonth: false });
    expect(g[6]).toEqual({ iso: "2026-11-01", day: 1, inMonth: true });
    expect(g.filter((d) => d.inMonth)).toHaveLength(30);
  });
  it("Sunday-first grid opens on the 1st when the month starts on Sunday", () => {
    expect(monthGrid(2026, 10, 0)[0]!.iso).toBe("2026-11-01");
  });
  it("handles February in a leap year", () => {
    expect(monthGrid(2028, 1).filter((d) => d.inMonth)).toHaveLength(29);
  });
});

describe("addDays / todayIn", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("uses the account time zone", () => {
    const t = new Date("2026-11-10T23:30:00Z");
    expect(todayIn("Europe/Lisbon", t)).toBe("2026-11-10");
    expect(todayIn("Asia/Tokyo", t)).toBe("2026-11-11");
    expect(todayIn("Not/AZone", t)).toBe("2026-11-10");
  });
});
