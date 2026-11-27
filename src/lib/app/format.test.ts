import { describe, expect, it } from "vitest";
import { CV_LOCALES } from "@/lib/cv/constants";
import { fmtDate, fmtHours, fmtMoney, fmtRelative } from "./format";

const now = new Date("2026-11-26T10:00:00Z"); // Thursday, Lisbon is UTC+0 in November

describe("fmtDate", () => {
  it("list: day + short month, year only when not the current year, no dots", () => {
    expect(fmtDate("2026-11-12T12:00:00Z", "list", "pt", { now })).toBe("12 nov");
    expect(fmtDate("2026-11-12T12:00:00Z", "list", "en", { now })).toBe("12 Nov");
    expect(fmtDate("2026-11-12T12:00:00Z", "list", "es", { now })).toBe("12 nov");
    expect(fmtDate("2025-11-12T12:00:00Z", "list", "pt", { now })).toBe("12 nov 2025");
    expect(fmtDate("2026-09-03T12:00:00Z", "list", "pt", { now })).toBe("3 set");
    expect(fmtDate("2026-12-03T12:00:00Z", "list", "es", { now })).toBe("3 dic");
  });

  it("detail: short weekday + list date", () => {
    expect(fmtDate("2026-11-12T12:00:00Z", "detail", "pt", { now })).toBe("quinta, 12 nov");
    expect(fmtDate("2026-11-12T12:00:00Z", "detail", "en", { now })).toBe("Thu, 12 Nov");
    expect(fmtDate("2026-11-12T12:00:00Z", "detail", "es", { now })).toBe("jue, 12 nov");
  });

  it("full: long weekday, day and long month", () => {
    expect(fmtDate("2026-11-26T12:00:00Z", "full", "pt", { now })).toBe("quinta-feira, 26 de novembro");
    expect(fmtDate("2026-11-26T12:00:00Z", "full", "en", { now })).toBe("Thursday, 26 November");
    expect(fmtDate("2026-11-26T12:00:00Z", "full", "es", { now })).toBe("jueves, 26 de noviembre");
    expect(fmtDate("2025-11-26T12:00:00Z", "full", "pt", { now })).toBe("quarta-feira, 26 de novembro de 2025");
  });

  it("uses the account's time zone (default Europe/Lisbon)", () => {
    const d = "2026-01-01T01:00:00Z";
    const jan = new Date("2026-01-05T12:00:00Z");
    expect(fmtDate(d, "list", "pt", { now: jan })).toBe("1 jan");
    expect(fmtDate(d, "list", "pt", { now: jan, timeZone: "America/Sao_Paulo" })).toBe("31 dez 2025");
    expect(fmtDate(d, "list", "pt", { now: jan, timeZone: null })).toBe("1 jan");
  });

  it("year boundary: last year's date shows the year", () => {
    expect(fmtDate("2025-12-31T12:00:00Z", "list", "en", { now: new Date("2026-01-02T09:00:00Z") })).toBe("31 Dec 2025");
  });

  it("never shows a trailing dot in any App locale", () => {
    for (const l of CV_LOCALES) for (let m = 0; m < 12; m++) {
      const s = fmtDate(new Date(Date.UTC(2026, m, 15, 12)), "detail", l, { now });
      expect(s, `${l} ${m}`).not.toMatch(/\.(\s|$)/);
    }
  });
});

describe("fmtRelative", () => {
  it("past", () => {
    expect(fmtRelative("2026-11-26T09:59:40Z", "pt", { now })).toBe("agora");
    expect(fmtRelative("2026-11-26T09:55:00Z", "pt", { now })).toBe("há 5 min");
    expect(fmtRelative("2026-11-26T05:00:00Z", "pt", { now })).toBe("há 5 h");
    expect(fmtRelative("2026-11-25T08:00:00Z", "pt", { now })).toBe("ontem");
    expect(fmtRelative("2026-11-24T08:00:00Z", "pt", { now })).toBe("há 2 dias");
    expect(fmtRelative("2026-11-24T08:00:00Z", "en", { now })).toBe("2 days ago");
    expect(fmtRelative("2026-11-24T08:00:00Z", "es", { now })).toBe("hace 2 días");
  });

  it("after 7 days falls back to the list date", () => {
    expect(fmtRelative("2026-11-10T08:00:00Z", "pt", { now })).toBe("10 nov");
  });

  it("future", () => {
    expect(fmtRelative("2026-11-26T15:00:00Z", "pt", { now })).toBe("daqui a 5 h");
    expect(fmtRelative("2026-11-27T12:00:00Z", "pt", { now })).toBe("amanhã");
    expect(fmtRelative("2026-11-29T12:00:00Z", "pt", { now })).toBe("daqui a 3 dias");
    expect(fmtRelative("2026-11-29T12:00:00Z", "en", { now })).toBe("in 3 days");
  });
});

describe("fmtMoney", () => {
  // Intl uses no-break spaces (U+00A0 / U+202F); compare with plain spaces.
  const sp = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
  it("groups 4-digit amounts and uses the real minus", () => {
    expect(sp(fmtMoney(159267, "EUR", "pt"))).toBe("1 592,67 €");
    expect(sp(fmtMoney(159267, "EUR", "en"))).toBe("€1,592.67");
    expect(sp(fmtMoney(159267, "EUR", "es"))).toBe("1.592,67 €");
    expect(sp(fmtMoney(8987, "EUR", "pt", { sign: true }))).toBe("+89,87 €");
    expect(sp(fmtMoney(-1000, "EUR", "pt", { sign: true }))).toBe("−10,00 €");
    expect(sp(fmtMoney(0, "EUR", "pt", { sign: true }))).toBe("0,00 €");
  });
});

describe("fmtHours", () => {
  it("one decimal at most, whole hours without decimals", () => {
    expect(fmtHours(210, "pt")).toBe("3,5 h");
    expect(fmtHours(210, "en")).toBe("3.5 h");
    expect(fmtHours(240, "es")).toBe("4 h");
    expect(fmtHours(20, "pt")).toBe("0,3 h");
    expect(fmtHours(0, "pt")).toBe("0 h");
  });

  it("a few minutes are not 0 h (APP-528): under 6 min reads < 0,1 h", () => {
    expect(fmtHours(1, "pt")).toBe("< 0,1 h");
    expect(fmtHours(5, "en")).toBe("< 0.1 h");
    expect(fmtHours(6, "pt")).toBe("0,1 h");
    expect(fmtHours(3, "es")).toBe("< 0,1 h");
  });
});

describe("fmtTime (APP-519)", () => {
  it("24 h clock in the account's time zone", async () => {
    const { fmtTime } = await import("./format");
    expect(fmtTime("2026-12-01T15:00:00Z", "pt", { timeZone: "Europe/Lisbon" })).toBe("15:00");
    expect(fmtTime("2026-12-01T15:00:00Z", "en", { timeZone: "America/New_York" })).toBe("10:00");
    expect(fmtTime("2026-12-01T00:05:00Z", "es", { timeZone: "UTC" })).toBe("00:05");
  });
});
