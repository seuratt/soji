import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { baseCurrencyBlock, baseCurrencyOptions } from "./money-base";
import { FX_CURRENCIES } from "./fx";
import { MONEY_V2_COPY } from "./copy-money-v2";

describe("Dinheiro › moeda base (APP-539 B1)", () => {
  it("lists every supported currency once, the account's first, with its name", () => {
    const o = baseCurrencyOptions(FX_CURRENCIES, "BRL", "pt-PT");
    expect(o).toHaveLength(FX_CURRENCIES.length);
    expect(o[0]!.value).toBe("BRL");
    expect(new Set(o.map((x) => x.value)).size).toBe(FX_CURRENCIES.length);
    expect(o.find((x) => x.value === "EUR")!.label).toMatch(/^EUR · euro/i);
  });

  it("keeps the list order when the stored currency is not supported", () => {
    expect(baseCurrencyOptions(["USD", "EUR"], "XYZ", "en").map((x) => x.value)).toEqual(["USD", "EUR"]);
  });

  it("only a real change to a known currency can be confirmed", () => {
    expect(baseCurrencyBlock(FX_CURRENCIES, "EUR", "EUR")).toBe("same");
    expect(baseCurrencyBlock(FX_CURRENCIES, "EUR", "XYZ")).toBe("unknown");
    expect(baseCurrencyBlock(FX_CURRENCIES, "EUR", "USD")).toBeNull();
  });

  it("has the texts in every App language, saying records keep their own currency", () => {
    for (const l of ["en", "pt", "es"] as const) {
      const b = MONEY_V2_COPY[l].summary.base;
      for (const v of Object.values(b)) expect(typeof v === "string" ? v.length : Object.keys(v).length).toBeGreaterThan(0);
      expect(b.confirm).toContain("{cur}");
    }
  });

  it("the Resumo calls the existing server action (no new one)", () => {
    const src = readFileSync(join(process.cwd(), "src/components/app/v2/screens/money/base-currency.tsx"), "utf8");
    expect(src).toContain("setFinanceCurrency");
    expect(src).not.toMatch(/window\.confirm|<select/);
  });
});
