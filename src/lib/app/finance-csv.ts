import { parseDate } from "./csv-parse";
import { parseMoneyInput } from "./format";
import { entryDateError, type EntryDateError } from "./date-guards";

/**
 * Finance CSV import (APP-527): column guess, the file's decimal separator and the row rules, as pure functions shared by
 * the v2 Movimentos import and the v1 board. The server action `importEntries` checks every row again.
 *
 * QA (APP-527 I1–I3):
 * - amounts are read with the one App parser (`parseMoneyInput`) and the file's decimal separator ("," or "."), guessed
 *   from the file and changeable in the dialog: "1.500" in a comma-decimal file is 1 500, never 1,50;
 * - dates must be real calendar days and follow the App date rules (paid ≤ today, pending ≤ +365 days, ≥ 10 years back);
 * - a negative amount ("-25", "(25)", "25-") is never turned into income: in an income file it is left out ("negative");
 *   in an expense file the absolute value is the expense.
 * Rows left out come back with their line number and reason so the preview can list them.
 */
export const FIN_CSV_COLUMNS = ["date", "amount", "currency", "platform", "hours", "status"] as const;
export type FinCsvColumn = (typeof FIN_CSV_COLUMNS)[number];
export type FinCsvMap = Record<FinCsvColumn, number>;
export type CsvDecimal = "," | ".";

export function guessFinColumns(header: string[]): FinCsvMap {
  const find = (re: RegExp) => header.findIndex((x) => re.test(x.toLowerCase()));
  return {
    date: find(/date|data|fecha/),
    amount: find(/amount|valor|importe|total|net|gross/),
    currency: find(/currency|moeda|moneda/),
    platform: find(/platform|client|plataforma|cliente|project|projeto/),
    hours: find(/hour|hora/),
    status: find(/status|estado/),
  };
}

/** Decimal separator of a file: the separator that ends the amounts with 1–2 digits after it wins; ties → the locale's. */
export function guessDecimal(values: string[], locale: string): CsvDecimal {
  let comma = 0;
  let dot = 0;
  for (const v of values) {
    const s = v.replace(/[^\d.,]/g, "");
    if (/,\d{1,2}$/.test(s)) comma++;
    else if (/\.\d{1,2}$/.test(s)) dot++;
  }
  if (comma === dot) return locale === "en" ? "." : ",";
  return comma > dot ? "," : ".";
}

/** Signed amount from a CSV cell: currency signs and spaces ignored; "-25", "(25)", "25-" are negative. */
export function csvAmount(raw: string, decimal: CsvDecimal): { value: number; negative: boolean } | null {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[^\d.,\-−]/g, "");
  if (/^[-−]/.test(s)) {
    negative = true;
    s = s.slice(1);
  } else if (/[-−]$/.test(s)) {
    negative = true;
    s = s.slice(0, -1);
  }
  const value = parseMoneyInput(s, decimal === "," ? "pt" : "en");
  return value == null || value <= 0 ? null : { value, negative };
}

export type FinCsvRow = {
  kind: "INCOME" | "EXPENSE";
  date: string;
  amount: number;
  currency: string;
  platform: string | null;
  hours: number | null;
  status: "PAID" | "PENDING";
  category: "other" | null;
};
export type FinCsvRejectReason = "date" | "amount" | "negative" | EntryDateError;
export type FinCsvRejected = { line: number; reason: FinCsvRejectReason };

/** Rows ready to import and the ones left out (with the file line, header = line 1). */
export function finCsvRows(
  table: string[][],
  map: FinCsvMap,
  kind: "INCOME" | "EXPENSE",
  defaultCurrency: string,
  currencies: readonly string[],
  opts: { decimal: CsvDecimal; today: string; max?: number },
): { rows: FinCsvRow[]; rejected: FinCsvRejected[] } {
  const max = opts.max ?? 2000;
  const rows: FinCsvRow[] = [];
  const rejected: FinCsvRejected[] = [];
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    if (rows.length >= max) return;
    if (r.every((c) => !String(c ?? "").trim())) return; // blank line
    const date = map.date >= 0 ? parseDate(r[map.date] ?? "") : null;
    if (!date) return void rejected.push({ line, reason: "date" });
    const amt = map.amount >= 0 ? csvAmount(r[map.amount] ?? "", opts.decimal) : null;
    if (!amt) return void rejected.push({ line, reason: "amount" });
    if (amt.negative && kind === "INCOME") return void rejected.push({ line, reason: "negative" });
    const st = map.status >= 0 ? (r[map.status] ?? "").toLowerCase() : "";
    const status: FinCsvRow["status"] = kind === "INCOME" && /pend|process|wait/.test(st) ? "PENDING" : "PAID";
    const dateErr = entryDateError(date, opts.today, { kind, status });
    if (dateErr) return void rejected.push({ line, reason: dateErr });
    const rc = map.currency >= 0 ? (r[map.currency] ?? "").toUpperCase().trim() : "";
    const h = kind === "INCOME" && map.hours >= 0 ? csvAmount(r[map.hours] ?? "", opts.decimal) : null;
    rows.push({
      kind,
      date,
      amount: amt.value,
      currency: currencies.includes(rc) ? rc : defaultCurrency,
      platform: map.platform >= 0 ? (r[map.platform] ?? "").trim().slice(0, 80) || null : null,
      hours: h && !h.negative && h.value <= 1000 ? h.value : null,
      status,
      category: kind === "EXPENSE" ? "other" : null,
    });
  });
  return { rows, rejected };
}

/** A real calendar day "YYYY-MM-DD" (server-side check for imports). */
export function isRealDay(ymd: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return false;
  const t = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return t.getUTCFullYear() === +m[1]! && t.getUTCMonth() === +m[2]! - 1 && t.getUTCDate() === +m[3]!;
}
