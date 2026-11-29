import { describe, expect, it } from "vitest";
import { buildPayReport, currentMonth, finalStatus, monthBounds, monthClosed, previousMonth, reportCsv, type PayReportData } from "./pay-report";
import { MIN_N, PAY_COUNTRIES, type PayJob } from "./pay-index";
import { monthLabel } from "./report-format";
import { groupOf } from "./sitemap-groups";

const job = (over: Partial<PayJob> = {}): PayJob => ({
  company: "Mercor", location: "Worldwide", remote: true, salaryMin: 40, salaryMax: 60, salaryCurrency: "USD",
  referralUrl: `https://x/${Math.random()}`, categories: ["legal"], updatedAt: new Date("2026-11-20T00:00:00Z"), ...over,
});
const flow = (createdAt: string, updatedAt: string, active: boolean, expiresAt: string | null = null) => ({ createdAt: new Date(createdAt), updatedAt: new Date(updatedAt), active, expiresAt: expiresAt ? new Date(expiresAt) : null });

describe("months", () => {
  it("bounds, previous month and closing are UTC", () => {
    expect(monthBounds("2026-11")).toEqual({ start: new Date("2026-11-01T00:00:00Z"), end: new Date("2026-12-01T00:00:00Z") });
    expect(previousMonth(new Date("2026-12-01T00:05:00Z"))).toBe("2026-11");
    expect(previousMonth(new Date("2027-01-01T09:00:00Z"))).toBe("2026-12");
    expect(monthClosed("2026-11", new Date("2026-11-30T23:59:59Z"))).toBe(false);
    expect(monthClosed("2026-11", new Date("2026-12-01T00:00:00Z"))).toBe(true);
    expect(() => monthBounds("2026-13")).toThrow();
    expect(monthLabel("2026-11", "pt")).toBe("novembro de 2026");
    expect(monthLabel("2026-11", "en")).toBe("November 2026");
  });
});

describe("buildPayReport", () => {
  const open = Array.from({ length: MIN_N }, (_, i) => job({ salaryMin: 20 + i * 10, salaryMax: 30 + i * 10 }));
  const all = [
    flow("2026-11-03", "2026-11-03", true), // new
    flow("2026-10-03", "2026-11-10", false), // closed (archived in November)
    flow("2026-10-03", "2026-10-20", false), // closed in October: not counted
    flow("2026-10-03", "2026-10-03", true, "2026-11-25"), // expired in November
    flow("2026-12-01", "2026-12-01", true), // December: not counted
  ];
  it("computes pay, groups with n >= MIN_N, new and closed roles of the month", () => {
    const r = buildPayReport({ month: "2026-11", asOf: new Date("2026-12-01T06:00:00Z"), preview: false, open, all, previous: null });
    expect(r.overall?.median).toBe(45);
    expect(r.fields.map((f) => f.slug)).toEqual(["legal"]);
    expect(r.platforms.map((p) => p.name)).toEqual(["Mercor"]);
    expect(r.newRoles).toBe(1);
    expect(r.closedRoles).toBe(2);
    expect(r.topFields).toEqual([{ slug: "legal", open: MIN_N }]);
    expect(r.countries).toHaveLength(PAY_COUNTRIES.length);
    expect(r.countries.find((c) => c.iso === "IN")?.stat?.n).toBe(MIN_N);
    expect(r.vsPrevious).toBeNull();
  });
  it("compares with the previous final edition only, never with a preview", () => {
    const prev = { month: "2026-10", preview: false, openRoles: 30, overall: { n: 9, median: 50, p25: 40, p75: 60 } } as PayReportData;
    expect(buildPayReport({ month: "2026-11", asOf: new Date(), preview: false, open, all, previous: prev }).vsPrevious).toEqual({ month: "2026-10", median: 50, openRoles: 30 });
    expect(buildPayReport({ month: "2026-11", asOf: new Date(), preview: false, open, all, previous: { ...prev, preview: true } }).vsPrevious).toBeNull();
  });
  it("CSV: header, preview note, source line", () => {
    const r = buildPayReport({ month: "2026-11", asOf: new Date("2026-11-29T12:00:00Z"), preview: true, open, all, previous: null });
    const csv = reportCsv(r, (s) => s).split("\n");
    expect(csv[0]).toBe("section,label,roles,median_usd_hour,p25_usd_hour,p75_usd_hour");
    expect(csv[1]).toMatch(/^note,PREVIEW with data up to 2026-11-29T12:00:00.000Z/);
    expect(csv).toContain("overall,All roles with hourly pay,5,45,35,55");
    expect(csv.some((l) => l.startsWith("source,SOJI AI training pay report, 2026-11") || l.startsWith('source,"SOJI AI training pay report, 2026-11'))).toBe(true);
  });
  it("report pages have their own sitemap group", () => {
    expect(groupOf("https://hiring.sojistudio.com/reports/ai-training-pay/2026-11")).toBe("reports-en");
    expect(groupOf("https://hiring.sojistudio.com/pt/reports")).toBe("reports-pt");
  });
});

describe("when a final edition may be written (QA D5a F5-2)", () => {
  it("only the month that just closed, in the first 7 days after it ends", () => {
    expect(finalStatus("2026-11", new Date("2026-11-30T23:59:59Z"))).toBe("not-closed");
    expect(finalStatus("2026-11", new Date("2026-12-01T00:00:00Z"))).toBe("ok");
    expect(finalStatus("2026-11", new Date("2026-12-07T23:59:59Z"))).toBe("ok");
    expect(finalStatus("2026-11", new Date("2026-12-08T00:00:00Z"))).toBe("too-late");
    expect(finalStatus("2026-10", new Date("2026-11-29T13:52:00Z"))).toBe("too-late");
    expect(finalStatus("2019-01", new Date("2026-11-29T13:52:00Z"))).toBe("too-late");
    expect(finalStatus("2026-12", new Date("2027-01-01T06:00:00Z"))).toBe("ok");
    expect(currentMonth(new Date("2026-11-29T12:00:00Z"))).toBe("2026-11");
  });
});
