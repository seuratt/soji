import { describe, expect, it } from "vitest";
import { currencyFlag, formatMoney, share } from "./money";

describe("money helpers", () => {
  it("formats cents per locale, with an optional sign", () => {
    expect(formatMoney(81250, "USD", "en")).toBe("$812.50");
    expect(formatMoney(-960, "EUR", "en", { sign: true })).toBe("−€9.60");
    expect(formatMoney(27500, "USD", "en", { sign: true })).toBe("+$275.00");
    expect(formatMoney(96240, "EUR", "pt").replace(/\s/g, " ")).toBe("962,40 €");
  });
  it("share rounds and never divides by zero", () => {
    expect(share(962, 1380)).toBe(70);
    expect(share(5, 0)).toBe(0);
  });
  it("flags known currencies only", () => {
    expect(currencyFlag("USD")).toBe("🇺🇸");
    expect(currencyFlag("eur")).toBe("🇪🇺");
    expect(currencyFlag("XYZ")).toBe("");
  });
});
