import { describe, expect, it } from "vitest";
import { MONEY_TABS, MONEY_V2_COPY, moneyTab } from "./copy-money-v2";

describe("Dinheiro v2 (APP-525)", () => {
  it("?tab= falls back to the summary for unknown or missing values", () => {
    expect(moneyTab(undefined)).toBe("summary");
    expect(moneyTab("platforms")).toBe("platforms");
    expect(moneyTab(["movements", "x"])).toBe("movements");
    expect(moneyTab("vault")).toBe("summary");
  });

  it("three tabs, in order, labelled in every language", () => {
    expect(MONEY_TABS).toEqual(["summary", "movements", "platforms"]);
    for (const c of Object.values(MONEY_V2_COPY)) for (const t of MONEY_TABS) expect(c.tabs[t].length).toBeGreaterThan(0);
  });


  it("Resumo copy (APP-526): same keys in every language, placeholders kept", () => {
    const keys = (o: object) => JSON.stringify(Object.keys(o).sort());
    const pt = MONEY_V2_COPY.pt.summary;
    for (const c of Object.values(MONEY_V2_COPY)) {
      expect(keys(c.summary)).toBe(keys(pt));
      expect(c.summary.received).toContain("{month}");
      expect(c.summary.goalLeft).toMatch(/\{left\}.*\{perDay\}/);
      expect(c.summary.goalLine).toContain("{goal}");
    }
  });
});

