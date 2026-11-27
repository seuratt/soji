import { describe, expect, it } from "vitest";
import { MONEY_TABS, MONEY_V2_COPY, moneyTab } from "./copy-money-v2";
import { isMoneyToolPath } from "./v2-screens";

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

  it("recognises the Ferramentas pages (and nothing else) for the ← Dinheiro link", () => {
    for (const p of ["/pt/app/vault", "/app/report", "/es/app/year", "/pt/app/calculator", "/app/payouts", "/pt/app/finance/statement", "/pt/app/finance/statement/card"]) expect(isMoneyToolPath(p)).toBe(true);
    for (const p of ["/pt/app/finance", "/pt/app/platforms", "/pt/app/vaults", "/pt/app/jobs", "/pt/app/report-x"]) expect(isMoneyToolPath(p)).toBe(false);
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

