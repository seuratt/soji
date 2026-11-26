import { describe, expect, it } from "vitest";
import { formatPay, payPeriod } from "./format-pay";

const job = (min: number | null, max: number | null, currency = "USD", salaryText: string | null = null) => ({ salary: { min, max, currency }, salaryText });

describe("formatPay", () => {
  it("hourly ranges: symbol after the number in pt/es, before it in en, en dash without spaces", () => {
    expect(formatPay(job(45, 60), "pt")).toBe("45–60 US$/h");
    expect(formatPay(job(45, 60), "es")).toBe("45–60 US$/h");
    expect(formatPay(job(45, 60), "en")).toBe("$45–60/h");
  });

  it("one value when min equals max or one side is missing", () => {
    expect(formatPay(job(14, 14, "EUR"), "pt")).toBe("14 €/h");
    expect(formatPay(job(25, null), "en")).toBe("$25/h");
    expect(formatPay(job(null, 30, "GBP"), "en")).toBe("£30/h");
  });

  it("currencies by locale", () => {
    expect(formatPay(job(20, 30, "EUR"), "en")).toBe("€20–30/h");
    expect(formatPay(job(20, 30, "GBP"), "pt")).toBe("20–30 £/h");
  });

  it("infers month and year from the size, years in thousands", () => {
    expect(formatPay(job(3000, 4500, "EUR"), "pt")).toBe("3000–4500 €/mês");
    expect(formatPay(job(90000, 120000), "pt")).toBe("90–120 k US$/ano");
    expect(formatPay(job(90000, 120000), "en")).toBe("$90–120k/yr");
    expect(formatPay(job(85500, 85500), "es")).toBe("85,5 k US$/año");
  });

  it("min ≤ 0 with a max → up to (QA M1)", () => {
    expect(formatPay(job(0, 60), "pt")).toBe("até 60 US$/h");
    expect(formatPay(job(0, 60), "en")).toBe("up to $60/h");
    expect(formatPay(job(-5, 60), "es")).toBe("hasta 60 US$/h");
  });

  it("negatives are missing (QA M2)", () => {
    expect(formatPay(job(10, -5), "en")).toBe("$10/h");
    expect(formatPay(job(-10, -5), "pt")).toBeNull();
  });

  it("no symbol → upper-case code after the number in every locale (QA M3)", () => {
    expect(formatPay(job(50, 50, "XYZ"), "en")).toBe("50 XYZ/h");
    expect(formatPay(job(50, 60, "us"), "en")).toBe("50–60 US/h");
    expect(formatPay(job(20, 30, "GBP"), "es")).toBe("20–30 GBP/h");
  });

  it("orders a reversed range", () => {
    expect(formatPay(job(60, 45), "pt")).toBe("45–60 US$/h");
  });

  it("Tech free text as it is, trimmed; nothing → null", () => {
    expect(formatPay(job(null, null, "USD", "  $120k –  $150k  "), "pt")).toBe("$120k – $150k");
    expect(formatPay(job(null, null), "pt")).toBeNull();
    expect(formatPay(job(0, 0), "pt")).toBeNull();
    expect(formatPay(job(null, null, "USD", "   "), "en")).toBeNull();
  });

  it("long values: years in thousands stay short, long Tech text capped with an ellipsis", () => {
    expect(formatPay(job(120000, 180000), "pt")).toBe("120–180 k US$/ano");
    const long = "USD 120,000 - 180,000 per year plus equity and bonus";
    const out = formatPay(job(null, null, "USD", long), "en")!;
    expect(out.length).toBe(40);
    expect(out.endsWith("…")).toBe(true);
    expect(formatPay(job(null, null, "USD", "x".repeat(40)), "en")).toBe("x".repeat(40));
  });

  it("unknown locale falls back to en; bad currency code shows the code", () => {
    expect(formatPay(job(10, 12), "fr")).toBe("$10–12/h");
    expect(formatPay(job(10, 12, "XX1"), "pt")).toBe("10–12 XX1/h");
  });
});

describe("payPeriod", () => {
  it("< 1000 hour, < 20000 month, else year", () => {
    expect(payPeriod(999)).toBe("hour");
    expect(payPeriod(1000)).toBe("month");
    expect(payPeriod(19999)).toBe("month");
    expect(payPeriod(20000)).toBe("year");
  });
});
