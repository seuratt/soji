import { describe, expect, it } from "vitest";
import { weekStart, byDay, calRange, filterItems, gridKey, leadOf, seriesToInput, shiftMonth, type SeriesRowV2 } from "./calendar-v2";
import type { CalItem } from "./reminders/service";

const item = (p: Partial<CalItem>): CalItem => ({ id: "x", kind: "reminder", date: "2026-11-27", time: null, title: "T", color: "slate", ...p });

describe("calendar v2 helpers (APP-532)", () => {
  it("month range is the 6-week grid, Monday first", () => {
    expect(calRange("month", "2026-11-27", "upcoming", "2026-11-27")).toEqual(["2026-10-26", "2026-12-06"]);
  });
  it("week range is Monday to Sunday around the anchor", () => {
    expect(calRange("week", "2026-11-27", "upcoming", "2026-11-27")).toEqual(["2026-11-23", "2026-11-29"]);
    expect(weekStart("2026-11-23")).toBe("2026-11-23");
    expect(weekStart("2026-11-29")).toBe("2026-11-23");
    expect(calRange("week", "2027-01-01", "upcoming", "2026-11-27")).toEqual(["2026-12-28", "2027-01-03"]);
  });
  it("list ranges look a year ahead or behind", () => {
    expect(calRange("list", "2026-11-27", "upcoming", "2026-11-27")).toEqual(["2026-11-27", "2027-11-27"]);
    expect(calRange("list", "2026-11-27", "past", "2026-11-27")).toEqual(["2025-11-27", "2026-11-26"]);
  });
  it("shifts months across years and never overflows short months", () => {
    expect(shiftMonth("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftMonth("2026-01-31", 1)).toBe("2026-02-01");
    expect(shiftMonth("2026-01-15", -1)).toBe("2025-12-01");
  });
  it("filters by kind and category", () => {
    const items = [item({ id: "a", kind: "reminder", categoryId: "c1" }), item({ id: "b", kind: "interview" }), item({ id: "c", kind: "reminder", categoryId: "c2" })];
    expect(filterItems(items, "all", "all").map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(filterItems(items, "reminder", "all").map((i) => i.id)).toEqual(["a", "c"]);
    expect(filterItems(items, "all", "c2").map((i) => i.id)).toEqual(["c"]);
  });
  it("groups by day keeping order", () => {
    const m = byDay([item({ id: "a", date: "2026-11-27" }), item({ id: "b", date: "2026-11-28" }), item({ id: "c", date: "2026-11-27" })]);
    expect(m.get("2026-11-27")!.map((i) => i.id)).toEqual(["a", "c"]);
  });
  it("arrow keys move by day and week; Home/End go to Monday/Sunday", () => {
    expect(gridKey("2026-11-27", "ArrowRight")).toBe("2026-11-28");
    expect(gridKey("2026-11-01", "ArrowLeft")).toBe("2026-10-31");
    expect(gridKey("2026-11-27", "ArrowDown")).toBe("2026-12-04");
    expect(gridKey("2026-11-27", "Home")).toBe("2026-11-23"); // Friday → Monday
    expect(gridKey("2026-11-27", "End")).toBe("2026-11-29");
    expect(gridKey("2026-11-27", "a")).toBeNull();
    expect(gridKey("2026-11-27", "PageDown")).toBe("2026-12-27");
    expect(gridKey("2026-01-31", "PageDown")).toBe("2026-02-28");
    expect(gridKey("2026-01-15", "PageUp")).toBe("2025-12-15");
  });
  it("re-creates a deleted series from its row", () => {
    const s: SeriesRowV2 = { id: "r1", title: "IVA", notes: null, categoryId: "c1", startDate: "2026-01-20", time: null, unit: "MONTH", interval: 3, byMonths: [1, 4, 7, 10], monthDay: 20, endDate: null, count: null, leadDays: 5, email: true, sourceUrl: null, templateKey: "pt-iva" };
    const i = seriesToInput(s);
    expect(i).toMatchObject({ title: "IVA", unit: "MONTH", interval: 3, byMonths: [1, 4, 7, 10], monthDay: 20, templateKey: "pt-iva" });
    expect(i.leadDays).toBe(0); // 5 is not a form value
    expect(leadOf(3)).toBe(3);
  });
});
