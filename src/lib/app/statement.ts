import { z } from "zod";
import { parseMoneyInput } from "./format";
import { entryDateError, loggedDateOk } from "./date-guards";

export type PasteDateError = "date_future_paid" | "date_too_far" | "date_too_old" | "date_future";
/**
 * Date rules for a pasted sheet row (APP-532 B QA I3), the same as typing it: a payment follows `entryDateError` (paid → not in
 * the future, not older than 10 years); hours follow the logged-time rule (today or before, at most 10 years back).
 */
export function pasteRowDateError(row: { date: string; kind: string }, today: string): PasteDateError | null {
  if (row.kind === "payment") return entryDateError(row.date, today, { kind: "INCOME", status: "PAID" });
  if (loggedDateOk(row.date, today)) return null;
  return row.date > today ? "date_future" : "date_too_old";
}

/**
 * Amounts typed in the monthly check (APP-527, carried from APP-526 QA I1): "expected" and the explained difference, read by
 * locale with the one App money parser ("1.500,50" in pt, "1,500.50" in en). Before, only "1500.5"/"1500,5" were accepted
 * and grouped thousands threw. Returns cents, or null when a value is invalid or the difference exceeds the expected amount.
 */
export function parseStatementAmounts(raw: { expected: unknown; explained: unknown }, locale: string): { expectedCents: number; explainedCents: number } | null {
  const expected = parseMoneyInput(String(raw.expected ?? ""), locale, { max: 21_474_836 });
  const explainedRaw = String(raw.explained ?? "").trim();
  const explained = explainedRaw === "" ? 0 : parseMoneyInput(explainedRaw, locale, { max: 21_474_836 });
  if (expected == null || explained == null) return null;
  const expectedCents = Math.round(expected * 100);
  const explainedCents = Math.round(explained * 100);
  if (explainedCents > expectedCents) return null;
  return { expectedCents, explainedCents };
}
export const periodSchema = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);
export const groupSchema = z.object({
  platform: z.string().trim().min(1).max(80),
  currency: z.string().regex(/^[A-Z]{3}$/),
  period: periodSchema,
});
// APP-527 QA M2: pasted amounts read with the one App parser. A sheet copy has no locale, so both separators are accepted
// the parser's way: "1.500,50" and "1,500.50" are 1 500,50; "1.500" (pt-style thousands) is 1 500; "12,5"/"12.5" are 12,5.
const amount = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = parseMoneyInput(v, "pt", { max: 21_474_836 }) ?? parseMoneyInput(v, "en", { max: 21_474_836 });
    if (n == null || n <= 0) {
      ctx.addIssue({ code: "custom", message: "Invalid amount" });
      return z.NEVER;
    }
    return Math.round(n * 100);
  })
  .pipe(z.number().int().positive().max(2147483647));
export const pasteRow = z
  .object({
    date: z.string().date(),
    platform: z.string().trim().min(1).max(80),
    currency: z.string().regex(/^[A-Z]{3}$/),
    kind: z.enum(["execution", "qualification", "payment"]),
    value: amount,
  })
  .refine((r) => r.kind === "payment" || r.value <= 2400);
export function statementTotals(
  expected: number,
  receipts: { amountCents: number }[],
  sessions: { minutes: number; timeKind: string | null }[],
) {
  const received = receipts.reduce((sum, r) => sum + r.amountCents, 0);
  const minutes = sessions.reduce((sum, r) => sum + r.minutes, 0);
  const execution = sessions.reduce(
    (sum, r) => sum + (r.timeKind === "qualification" ? 0 : r.minutes),
    0,
  );
  return {
    received,
    difference: expected - received,
    minutes,
    execution,
    executionRate:
      execution && receipts.length ? (received * 60) / execution : null,
    totalRate: minutes && receipts.length ? (received * 60) / minutes : null,
  };
}

export function explainedDifference(history: unknown, difference: number) {
  const latest = Array.isArray(history)
    ? history
        .slice()
        .reverse()
        .find((h) => h?.mode === "explain")
    : null;
  const amount = Number(latest?.amountCents ?? 0);
  return difference > 0 && Number.isSafeInteger(amount)
    ? Math.min(difference, Math.max(amount, 0))
    : 0;
}

/** Spreadsheets often have separate columns for paid amounts and hours worked. Keep the
 * original columns available for remapping. Ambiguous rows require an explicit choice. */
export function sheetMovementColumns(rows: string[][]): string[][] {
  const header = rows[0] ?? [];
  if (header.some((v) => /^(type|tipo|kind)$/i.test(v))) return rows;
  const hour = header.findIndex((v) =>
    /^(horas|hours|worked hours|horas trabalhadas)$/i.test(v),
  );
  const paid = header.findIndex((v) =>
    /^(payment|pago|pagamento|recebido|received|amount|importe|valor)$/i.test(
      v,
    ),
  );
  if (hour < 0 && paid < 0) return rows;
  return [
    ["kind", "value", ...header],
    ...rows.slice(1).map((r) => {
      const h = r[hour] ?? "",
        p = r[paid] ?? "";
      if (Boolean(h) === Boolean(p)) return ["", "", ...r];
      return [h ? "execution" : "payment", h || p, ...r];
    }),
  ];
}

/** Keep source dates unmodified until the person confirms the sheet's date order. */
export function sheetDate(raw: string, order: "" | "mdy" | "dmy"): string {
  if (!order) return raw;
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(raw.trim());
  if (!parts) return raw;
  const [, first, second, year] = parts;
  const [month, day] = order === "mdy" ? [first!, second!] : [second!, first!];
  return [
    year!.length === 2 ? "20" + year : year,
    month.padStart(2, "0"),
    day.padStart(2, "0"),
  ].join("-");
}
