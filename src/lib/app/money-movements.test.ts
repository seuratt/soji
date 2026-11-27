import { describe, expect, it } from "vitest";
import { groupByDay, matchesType, movementTone, movementValue, parseMovementType, parsePeriod, pendingCount, periodRange, type Movement } from "./money-movements";
import { csvAmount, finCsvRows, guessDecimal, guessFinColumns, isRealDay } from "./finance-csv";
import { parseDate } from "./csv-parse";
import { parseStatementAmounts } from "./statement";

const m = (o: Partial<Movement>): Movement => ({
  id: "x",
  kind: "INCOME",
  status: "PAID",
  date: "2026-11-12",
  platform: "TELUS",
  project: null,
  category: null,
  amountCents: 10000,
  currency: "USD",
  amountBaseCents: 9200,
  hours: 4,
  workId: null,
  createdAt: "2026-11-12T10:00:00Z",
  locked: false,
  ...o,
});

describe("APP-527 money movements", () => {
  it("parses the period: month, year, fallback to the current month", () => {
    expect(parsePeriod("2026-10", "2026-11")).toEqual({ kind: "month", value: "2026-10" });
    expect(parsePeriod("2026", "2026-11")).toEqual({ kind: "year", value: "2026" });
    expect(parsePeriod("2026-13", "2026-11")).toEqual({ kind: "month", value: "2026-11" });
    expect(parsePeriod(undefined, "2026-11")).toEqual({ kind: "month", value: "2026-11" });
    expect(parsePeriod(["2025-01", "x"], "2026-11")).toEqual({ kind: "month", value: "2025-01" });
  });
  it("period ranges cover the month or year, December rolls over", () => {
    expect(periodRange({ kind: "month", value: "2026-12" })).toEqual({ from: new Date("2026-12-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") });
    expect(periodRange({ kind: "year", value: "2026" })).toEqual({ from: new Date("2026-01-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") });
  });
  it("filters by type", () => {
    expect(parseMovementType("pending")).toBe("pending");
    expect(parseMovementType("junk")).toBe("all");
    const exp = m({ kind: "EXPENSE" });
    const pend = m({ status: "PENDING" });
    expect(matchesType(exp, "expense")).toBe(true);
    expect(matchesType(exp, "paid")).toBe(false);
    expect(matchesType(pend, "pending")).toBe(true);
    expect(matchesType(pend, "paid")).toBe(false);
    expect(matchesType(m({}), "all")).toBe(true);
  });
  it("groups by day, newest day first, newest created first inside a day", () => {
    const days = groupByDay([m({ id: "a", date: "2026-11-01" }), m({ id: "b", date: "2026-11-12", createdAt: "2026-11-12T08:00:00Z" }), m({ id: "c", date: "2026-11-12", createdAt: "2026-11-12T09:00:00Z" })]);
    expect(days.map((d) => d.date)).toEqual(["2026-11-12", "2026-11-01"]);
    expect(days[0]!.rows.map((r) => r.id)).toEqual(["c", "b"]);
  });
  it("value: base currency when known, original otherwise; expenses negative", () => {
    expect(movementValue(m({}), "EUR")).toEqual({ cents: 9200, currency: "EUR", converted: true });
    expect(movementValue(m({ amountBaseCents: null }), "EUR")).toEqual({ cents: 10000, currency: "USD", converted: false });
    expect(movementValue(m({ kind: "EXPENSE", amountBaseCents: 500 }), "EUR").cents).toBe(-500);
  });
  it("tone and pending count", () => {
    expect(movementTone(m({}))).toBe("in");
    expect(movementTone(m({ status: "PENDING" }))).toBe("pending");
    expect(movementTone(m({ kind: "EXPENSE" }))).toBe("out");
    expect(pendingCount([m({ status: "PENDING" }), m({}), m({ kind: "EXPENSE", status: "PENDING" })])).toBe(1);
  });
});

describe("APP-527 finance CSV import", () => {
  const table = [
    ["Date", "Amount", "Currency", "Platform", "Hours", "Status"],
    ["2026-11-01", "120.50", "usd", "TELUS", "6", "Paid"],
    ["2026-11-02", "80", "", "Appen", "5000", "Pending"],
    ["", "10", "EUR", "X", "", ""],
    ["2026-11-03", "abc", "EUR", "Y", "", ""],
  ];
  it("guesses columns from the header (en/pt/es)", () => {
    expect(guessFinColumns(table[0]!)).toEqual({ date: 0, amount: 1, currency: 2, platform: 3, hours: 4, status: 5 });
    expect(guessFinColumns(["Data", "Valor", "Moeda", "Plataforma", "Horas", "Estado"]).amount).toBe(1);
  });
  const opts = { decimal: "." as const, today: "2026-11-27" };
  it("keeps rows with a date and an amount; default currency; hours capped at the server limit", () => {
    const { rows, rejected } = finCsvRows(table, guessFinColumns(table[0]!), "INCOME", "EUR", ["USD", "EUR"], opts);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ date: "2026-11-01", amount: 120.5, currency: "USD", platform: "TELUS", hours: 6, status: "PAID" });
    expect(rows[1]).toMatchObject({ currency: "EUR", hours: null, status: "PENDING" });
    expect(rejected).toEqual([
      { line: 4, reason: "date" },
      { line: 5, reason: "amount" },
    ]);
  });
  it("expenses: no hours, paid, category other", () => {
    const { rows } = finCsvRows(table, guessFinColumns(table[0]!), "EXPENSE", "EUR", ["USD", "EUR"], opts);
    expect(rows[0]).toMatchObject({ kind: "EXPENSE", hours: null, status: "PAID", category: "other" });
  });
});

describe("APP-527 QA I1–I3 · CSV amounts, dates and signs", () => {
  const head = ["date", "amount", "platform", "status"];
  const map = guessFinColumns(head);
  const rowsOf = (lines: string[][], decimal: "," | ".", kind: "INCOME" | "EXPENSE" = "INCOME") => finCsvRows([head, ...lines], map, kind, "EUR", ["EUR", "USD"], { decimal, today: "2026-11-27" });
  it("reads amounts with the file's decimal separator: '1.500' is 1 500 in a comma file, never 1,50", () => {
    expect(rowsOf([["2026-11-02", "1.500", "A", "paid"]], ",").rows[0]!.amount).toBe(1500);
    expect(rowsOf([["2026-11-02", "1.500,50", "A", "paid"]], ",").rows[0]!.amount).toBe(1500.5);
    expect(rowsOf([["2026-11-02", "1,500.50", "A", "paid"]], ".").rows[0]!.amount).toBe(1500.5);
    expect(rowsOf([["2026-11-02", "$12.5", "A", "paid"]], ".").rows[0]!.amount).toBe(12.5);
  });
  it("guesses the decimal separator from the values, ties go to the locale", () => {
    expect(guessDecimal(["1.500,50", "20,00", "3"], "en")).toBe(",");
    expect(guessDecimal(["1,500.50", "20.00"], "pt")).toBe(".");
    expect(guessDecimal(["1500", "20"], "pt")).toBe(",");
    expect(guessDecimal(["1500"], "en")).toBe(".");
  });
  it("negative amounts never become income; in an expense file the absolute value is used", () => {
    expect(csvAmount("-25", ".")).toEqual({ value: 25, negative: true });
    expect(csvAmount("(25.00)", ".")).toEqual({ value: 25, negative: true });
    expect(csvAmount("25-", ".")).toEqual({ value: 25, negative: true });
    expect(rowsOf([["2026-11-02", "-25", "Refund", "paid"]], ".").rejected).toEqual([{ line: 2, reason: "negative" }]);
    expect(rowsOf([["2026-11-02", "-25", "Fee", "paid"]], ".", "EXPENSE").rows[0]!.amount).toBe(25);
  });
  it("impossible days are refused (no roll-over) and the App date rules apply", () => {
    expect(parseDate("2026-02-31")).toBeNull();
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("29/02/2028")).toBe("2028-02-29");
    expect(isRealDay("2026-02-31")).toBe(false);
    expect(isRealDay("2026-02-28")).toBe(true);
    const r = rowsOf(
      [
        ["2026-02-31", "10", "A", "paid"],
        ["2099-01-01", "10", "A", "paid"],
        ["2027-06-01", "10", "A", "pending"],
        ["2028-06-01", "10", "A", "pending"],
        ["2010-01-01", "10", "A", "paid"],
      ],
      ".",
    );
    expect(r.rows.map((x) => x.date)).toEqual(["2027-06-01"]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["date", "date_future_paid", "date_too_far", "date_too_old"]);
  });
});

describe("APP-527 QA B1 · URL params", () => {
  it("junk type and period fall back to the defaults", () => {
    expect(parseMovementType("junk")).toBe("all");
    expect(parseMovementType("<script>")).toBe("all");
    expect(parseMovementType(null)).toBe("all");
    expect(parsePeriod("2026-1", "2026-11")).toEqual({ kind: "month", value: "2026-11" });
    expect(parsePeriod("20260", "2026-11")).toEqual({ kind: "month", value: "2026-11" });
  });
});

describe("APP-527 monthly check amounts (carried from APP-526 QA I1)", () => {
  it("reads amounts by locale", () => {
    expect(parseStatementAmounts({ expected: "1.500,50", explained: "" }, "pt")).toEqual({ expectedCents: 150050, explainedCents: 0 });
    expect(parseStatementAmounts({ expected: "1.500", explained: "12,5" }, "pt")).toEqual({ expectedCents: 150000, explainedCents: 1250 });
    expect(parseStatementAmounts({ expected: "1,500.50", explained: "0" }, "en")).toEqual({ expectedCents: 150050, explainedCents: 0 });
    // The value the form writes back (JS number) still reads right.
    expect(parseStatementAmounts({ expected: "1500.5", explained: "0" }, "pt")).toEqual({ expectedCents: 150050, explainedCents: 0 });
  });
  it("pasted sheet amounts use the same parser (QA M2)", async () => {
    const { pasteRow } = await import("./statement");
    const base = { date: "2026-11-02", platform: "P", currency: "EUR", kind: "payment" as const };
    expect(pasteRow.parse({ ...base, value: "1.500,50" }).value).toBe(150050);
    expect(pasteRow.parse({ ...base, value: "1,500.50" }).value).toBe(150050);
    expect(pasteRow.parse({ ...base, value: "1.500" }).value).toBe(150000);
    expect(pasteRow.safeParse({ ...base, value: "1e3" }).success).toBe(false);
  });
  it("rejects invalid input and a difference above the expected amount", () => {
    expect(parseStatementAmounts({ expected: "1e3", explained: "" }, "en")).toBeNull();
    expect(parseStatementAmounts({ expected: "", explained: "" }, "pt")).toBeNull();
    expect(parseStatementAmounts({ expected: "10", explained: "11" }, "pt")).toBeNull();
    expect(parseStatementAmounts({ expected: "-5", explained: "" }, "pt")).toBeNull();
  });
});
