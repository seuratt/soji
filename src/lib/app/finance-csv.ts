import { parseAmount, parseDate } from "./csv-parse";

/**
 * Finance CSV import (APP-527, v2 Movimentos › Importar CSV): the same column guess and row rules as the v1 board, as pure
 * functions. The browser maps the file; the server action `importEntries` validates again and skips repeated rows.
 */
export const FIN_CSV_COLUMNS = ["date", "amount", "currency", "platform", "hours", "status"] as const;
export type FinCsvColumn = (typeof FIN_CSV_COLUMNS)[number];
export type FinCsvMap = Record<FinCsvColumn, number>;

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

/** Rows with a date and an amount above 0; others are left out. Hours only for income, 0–1000 (the server limit). */
export function finCsvRows(table: string[][], map: FinCsvMap, kind: "INCOME" | "EXPENSE", defaultCurrency: string, currencies: readonly string[], max = 2000): FinCsvRow[] {
  const out: FinCsvRow[] = [];
  for (const r of table.slice(1)) {
    if (out.length >= max) break;
    const date = map.date >= 0 ? parseDate(r[map.date] ?? "") : null;
    const amount = map.amount >= 0 ? parseAmount(r[map.amount] ?? "") : null;
    if (!date || !amount) continue;
    const rc = map.currency >= 0 ? (r[map.currency] ?? "").toUpperCase().trim() : "";
    const st = map.status >= 0 ? (r[map.status] ?? "").toLowerCase() : "";
    const h = kind === "INCOME" && map.hours >= 0 ? parseAmount(r[map.hours] ?? "") : null;
    out.push({
      kind,
      date,
      amount,
      currency: currencies.includes(rc) ? rc : defaultCurrency,
      platform: map.platform >= 0 ? (r[map.platform] ?? "").trim().slice(0, 80) || null : null,
      hours: h != null && h <= 1000 ? h : null,
      status: kind === "INCOME" && /pend|process|wait/.test(st) ? "PENDING" : "PAID",
      category: kind === "EXPENSE" ? "other" : null,
    });
  }
  return out;
}
