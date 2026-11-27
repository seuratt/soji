import { describe, expect, it } from "vitest";
import { autoStage, buildPanel, parseHours } from "./platforms";

describe("autoStage", () => {
  it("follows works first, then applications", () => {
    expect(autoStage(["APPLIED"], ["ACTIVE"])).toBe("ACTIVE");
    expect(autoStage(["WORKING"], [])).toBe("ACTIVE");
    expect(autoStage([], ["PAUSED"])).toBe("PAUSED");
    expect(autoStage(["APPLIED", "INTERVIEW"], [])).toBe("ASSESSMENT");
    expect(autoStage(["APPLIED"], [])).toBe("APPLYING");
    expect(autoStage([], ["ENDED"])).toBe("ENDED");
    expect(autoStage(["SAVED"], [])).toBeNull();
  });
});

describe("buildPanel", () => {
  const panel = buildPanel({
    platforms: [{ id: "p1", name: "Outlier", stage: null, rateCents: 2500, currency: "USD", payCadence: "weekly", payDay: "Tuesday", notes: null }, { id: "p2", name: "Prolific", stage: "WAITLIST", rateCents: null, currency: "GBP", payCadence: null, payDay: null, notes: null }],
    applications: [{ company: "outlier", status: "APPLIED" }, { company: "Mercor", status: "INTERVIEW" }],
    works: [{ id: "w1", company: "Outlier ", status: "ACTIVE" }],
    income: [
      { platform: null, workId: "w1", amountBaseCents: 10000, status: "PAID" },
      { platform: "Outlier", workId: null, amountBaseCents: 5000, status: "PAID" },
      { platform: "Outlier", workId: null, amountBaseCents: 2000, status: "PENDING" },
      { platform: "Appen", workId: null, amountBaseCents: 3000, status: "PAID" },
    ],
    sessions: [{ platform: "outlier", minutes: 300 }, { platform: "Outlier", minutes: 300 }],
  });
  const by = Object.fromEntries(panel.map((r) => [r.key, r]));
  it("merges names case-insensitively and links work income", () => {
    expect(by.outlier).toMatchObject({ id: "p1", stage: "ACTIVE", applications: 1, activeWorks: 1, earnedCents: 15000, pendingCents: 2000, minutes: 600, perHourCents: 1500 });
  });
  it("keeps a manual stage and lists companies seen only in applications or finance", () => {
    expect(by.prolific).toMatchObject({ stage: "WAITLIST", stageManual: true });
    expect(by.mercor).toMatchObject({ stage: "ASSESSMENT", id: null });
    expect(by.appen).toMatchObject({ earnedCents: 3000, perHourCents: null });
  });
  it("sorts active platforms first", () => {
    expect(panel[0]!.key).toBe("outlier");
  });
});

describe("parseHours", () => {
  it("reads common formats", () => {
    expect(parseHours("2h30")).toBe(150);
    expect(parseHours("2,5")).toBe(150);
    expect(parseHours("1:45")).toBe(105);
    expect(parseHours("90m")).toBe(90);
    expect(parseHours("3")).toBe(180);
    expect(parseHours("25")).toBeNull();
    expect(parseHours("abc")).toBeNull();
    expect(parseHours("0")).toBeNull();
    // APP-528 QA M7: minutes 0–59 only.
    expect(parseHours("1:75")).toBeNull();
    expect(parseHours("1:59")).toBe(119);
    expect(parseHours("2h75")).toBeNull();
    expect(parseHours("2h05")).toBe(125);
  });
});
