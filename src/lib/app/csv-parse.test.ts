import { describe, expect, it } from "vitest";
import { parseAmount, parseCsv, parseDate } from "./csv-parse";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, CRLF, BOM and empty lines", () => {
    expect(parseCsv('﻿date,amount,note\r\n2026-11-09,"1,200.50","said ""hi"""\r\n\r\n2026-11-10,5,x')).toEqual([
      ["date", "amount", "note"],
      ["2026-11-09", "1,200.50", 'said "hi"'],
      ["2026-11-10", "5", "x"],
    ]);
  });
  it("detects semicolons", () => {
    expect(parseCsv("data;valor\n09/11/2026;12,50")).toEqual([["data", "valor"], ["09/11/2026", "12,50"]]);
  });
});

describe("parseDate / parseAmount", () => {
  it.each([
    ["2026-11-09", "2026-11-09"],
    ["09/11/2026", "2026-11-09"],
    ["11/25/2026", "2026-11-25"],
    ["9.11.2026", "2026-11-09"],
    ["Nov 9, 2026", "2026-11-09"],
  ])("date %s", (raw, out) => expect(parseDate(raw)).toBe(out));
  it("rejects junk dates", () => {
    expect(parseDate("tomorrow")).toBeNull();
  });
  it.each([
    ["$1,234.50", 1234.5],
    ["1.234,50 €", 1234.5],
    ["-12.00", 12],
    ["(15.00)", 15],
    ["0", null],
    ["abc", null],
  ])("amount %s", (raw, out) => expect(parseAmount(raw)).toBe(out));
});
