import { MONTH_RE } from "./pay-report";

/** "2026-11" → "November 2026" / "novembro de 2026" in the page language (UTC, so the month never shifts). */
export function monthLabel(month: string, locale: string) {
  const m = MONTH_RE.exec(month);
  if (!m) return month;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15));
  try {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  }
}
