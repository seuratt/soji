import { describe, expect, it } from "vitest";
import { setAside, taskToHourly, vaultSuggestion } from "./calc";
import { comparePayouts } from "./payout";
import { buildMessage, messageWords } from "./message";

describe("free tools", () => {
  it("task pay to hourly", () => {
    const r = taskToHourly(2, 6, 25)!;
    expect(r.hourly).toBe(20);
    expect(r.tasksPerHour).toBe(10);
    expect(r.vsTarget).toBeCloseTo(-0.2);
    expect(r.minutesForTarget).toBeCloseTo(4.8);
    expect(taskToHourly(0, 5)).toBeNull();
  });

  it("vault suggestion comes from the calculator and only counts money for the state", () => {
    const pt = vaultSuggestion("PT", 30000)!;
    expect(pt.currency).toBe("EUR");
    expect(pt.total).toBeGreaterThan(0);
    expect(pt.total).toBeLessThan(60);
    expect(pt.lines.every((l) => l.id !== "accounting" && l.id !== "expenses")).toBe(true);
    expect(vaultSuggestion("XX", 1000)).toBeNull();
  });

  it("set aside splits a payment by the saved lines", () => {
    expect(setAside(1000, [{ name: "IRS", percent: 20 }, { name: "SS", percent: 21.4 }])).toEqual({ parts: [{ name: "IRS", amount: 200 }, { name: "SS", amount: 214 }], total: 414, keep: 586 });
  });

  it("payout comparison orders by what you keep, with Wise live when available", () => {
    const rows = comparePayouts(1000, { pct: 0.5, fixed: 0, at: "2026-11-18" });
    expect(rows[0]).toMatchObject({ provider: "wise", keepLow: 995, keepHigh: 995, live: true });
    expect(rows.map((r) => r.provider)).toEqual(["wise", "payoneer", "paypal"]);
    expect(rows[2]).toMatchObject({ keepLow: 960, keepHigh: 970 });
  });

  it("message uses only what was typed and stays short", () => {
    const m = buildMessage({ role: "evaluator", jobTitle: "Spreadsheet QA Evaluator", company: "Mercor", name: "Ana", years: "6", field: "operations reporting", skills: "Excel, Google Sheets", languages: "English (fluent)", hours: "20" });
    expect(m).toContain("6 years of experience in operations reporting");
    expect(m).toContain("Mercor");
    expect(messageWords(m)).toBeLessThanOrEqual(120);
    const bare = buildMessage({ role: "annotator", jobTitle: "", company: "", name: "", years: "", field: "", skills: "", languages: "", hours: "" });
    expect(bare).not.toMatch(/undefined|years of experience/);
  });
});
