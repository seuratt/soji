import { describe, expect, it } from "vitest";
import { noticeDue, occurrenceDates, occurrences, presetOf, PRESETS, zonedToUtc } from "./engine";

const s = (o: Partial<Parameters<typeof occurrenceDates>[0]>) => ({ startDate: "2026-01-31", unit: "NONE" as const, interval: 1, ...o });

describe("occurrenceDates", () => {
  it("one-off", () => {
    expect(occurrenceDates(s({}), "2026-01-01", "2026-12-31")).toEqual(["2026-01-31"]);
    expect(occurrenceDates(s({}), "2026-02-01", "2026-12-31")).toEqual([]);
  });
  it("monthly on the 31st clamps short months", () => {
    expect(occurrenceDates(s({ unit: "MONTH" }), "2026-01-01", "2026-05-31")).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  });
  it("last day of the month in a leap year", () => {
    expect(occurrenceDates(s({ startDate: "2028-01-15", unit: "MONTH", monthDay: -1 }), "2028-01-01", "2028-03-31")).toEqual(["2028-01-31", "2028-02-29", "2028-03-31"]);
  });
  it("quarterly Social Security: last day of Jan/Apr/Jul/Oct", () => {
    expect(occurrenceDates(s({ startDate: "2026-01-01", unit: "MONTH", monthDay: -1, byMonths: [1, 4, 7, 10] }), "2026-01-01", "2026-12-31")).toEqual(["2026-01-31", "2026-04-30", "2026-07-31", "2026-10-31"]);
  });
  it("US estimated tax: 15 Apr/Jun/Sep/Jan as a yearly series with months", () => {
    expect(occurrenceDates(s({ startDate: "2026-01-01", unit: "YEAR", monthDay: 15, byMonths: [1, 4, 6, 9] }), "2026-01-01", "2027-01-31")).toEqual(["2026-01-15", "2026-04-15", "2026-06-15", "2026-09-15", "2027-01-15"]);
  });
  it("biweekly, daily and every 3 days", () => {
    expect(occurrenceDates(s({ startDate: "2026-11-02", unit: "WEEK", interval: 2 }), "2026-11-01", "2026-11-30")).toEqual(["2026-11-02", "2026-11-16", "2026-11-30"]);
    expect(occurrenceDates(s({ startDate: "2026-11-02", unit: "DAY", interval: 3 }), "2026-11-01", "2026-11-10")).toEqual(["2026-11-02", "2026-11-05", "2026-11-08"]);
  });
  it("yearly on 29 Feb clamps to 28 Feb", () => {
    expect(occurrenceDates(s({ startDate: "2028-02-29", unit: "YEAR" }), "2028-01-01", "2030-12-31")).toEqual(["2028-02-29", "2029-02-28", "2030-02-28"]);
  });
  it("ends after N occurrences or on an end date", () => {
    expect(occurrenceDates(s({ startDate: "2026-01-01", unit: "MONTH", count: 3 }), "2026-01-01", "2026-12-31")).toEqual(["2026-01-01", "2026-02-01", "2026-03-01"]);
    expect(occurrenceDates(s({ startDate: "2026-01-01", unit: "MONTH", count: 3 }), "2026-03-01", "2026-12-31")).toEqual(["2026-03-01"]);
    expect(occurrenceDates(s({ startDate: "2026-01-01", unit: "MONTH", endDate: "2026-02-15" }), "2026-01-01", "2026-12-31")).toEqual(["2026-01-01", "2026-02-01"]);
  });
});

describe("occurrences with exceptions", () => {
  const ser = { startDate: "2026-11-02", unit: "WEEK" as const, interval: 1, time: "10:00" };
  it("moved, skipped, done and other time", () => {
    const r = occurrences(ser, "2026-11-01", "2026-11-30", [
      { date: "2026-11-09", moveTo: "2026-11-11", timeOverride: "15:00" },
      { date: "2026-11-16", status: "SKIPPED" },
      { date: "2026-11-23", status: "DONE" },
    ]);
    expect(r.map((o) => [o.date, o.status, o.time])).toEqual([
      ["2026-11-02", null, "10:00"],
      ["2026-11-11", null, "15:00"],
      ["2026-11-16", "SKIPPED", "10:00"],
      ["2026-11-23", "DONE", "10:00"],
      ["2026-11-30", null, "10:00"],
    ]);
  });
  it("an occurrence moved into the range from outside shows up", () => {
    expect(occurrences(ser, "2026-12-01", "2026-12-31", [{ date: "2026-11-30", moveTo: "2026-12-02" }]).map((o) => o.date)[0]).toBe("2026-12-02");
  });
});

describe("presets", () => {
  it("round-trips", () => {
    for (const k of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) expect(presetOf(PRESETS[k])).toBe(k);
    expect(presetOf({ unit: "DAY", interval: 3 })).toBe("custom");
  });
});

describe("timing", () => {
  it("converts Lisbon wall time to UTC across DST", () => {
    expect(zonedToUtc("2026-07-01", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-07-01T08:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-12-01T09:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "09:00", "America/Sao_Paulo").toISOString()).toBe("2026-12-01T12:00:00.000Z");
  });
  const occ = { date: "2026-12-10", time: null };
  const tz = "Europe/Lisbon";
  it("lead notice N days before at 09:00, then the due one", () => {
    expect(noticeDue(occ, 3, tz, new Date("2026-12-07T08:59:00Z"))).toBeNull();
    expect(noticeDue(occ, 3, tz, new Date("2026-12-07T09:00:00Z"))).toBe("lead");
    expect(noticeDue(occ, 3, tz, new Date("2026-12-08T10:00:00Z"), { leadSentAt: new Date() })).toBeNull();
    expect(noticeDue(occ, 3, tz, new Date("2026-12-10T09:05:00Z"), { leadSentAt: new Date() })).toBe("due");
    expect(noticeDue(occ, 3, tz, new Date("2026-12-10T09:15:00Z"), { leadSentAt: new Date(), dueSentAt: new Date() })).toBeNull();
  });
  it("never more than 2 days late, never for done/skipped", () => {
    expect(noticeDue(occ, 0, tz, new Date("2026-12-13T10:00:00Z"))).toBeNull();
    expect(noticeDue(occ, 0, tz, new Date("2026-12-10T10:00:00Z"), { status: "DONE" })).toBeNull();
  });
  it("snooze fires again later", () => {
    const st = { dueSentAt: null, snoozeUntil: new Date("2026-12-11T09:00:00Z") };
    expect(noticeDue(occ, 0, tz, new Date("2026-12-10T12:00:00Z"), st)).toBeNull();
    expect(noticeDue(occ, 0, tz, new Date("2026-12-11T09:01:00Z"), st)).toBe("due");
  });
});
