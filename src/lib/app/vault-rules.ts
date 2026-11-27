/** Tax vault rules shared by the editors (v1, v2) and the server (APP-532 B QA I1). */
export const MAX_TAX_TOTAL = 100;

/** Per-line field errors, by the line's position in the editor. */
export type TaxLineErrors = Record<number, { name?: string; percent?: string }>;

/** True when the lines add up to more than 100 % (rounded to cents of a percent). */
export function taxTotalError(lines: { percent: number }[]): boolean {
  return Math.round(lines.reduce((s, l) => s + l.percent, 0) * 100) / 100 > MAX_TAX_TOTAL;
}
