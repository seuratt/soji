/**
 * Small CSV reader for the finance import (APP-222): quotes, escaped quotes, commas or semicolons (auto-detected), CRLF, BOM.
 * Also the value parsers for dates and amounts in the formats platforms export. Pure, tested.
 */
export function parseCsv(text: string, delimiter?: "\t"): string[][] {
  const t = text.replace(/^﻿/, "");
  const firstLine = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = delimiter ?? ((firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) {
      if (ch === '"' && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

/** "2026-11-09", "09/11/2026", "11/09/2026" (US when the first part > 12 is impossible), "9 Nov 2026" → YYYY-MM-DD. */
export function parseDate(raw: string): string | null {
  const v = raw.trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ok(+m[1]!, +m[2]!, +m[3]!);
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) {
    const a = +m[1]!;
    const b = +m[2]!;
    // Day first (Europe) unless that is impossible.
    return a > 12 || b <= 12 ? ok(+m[3]!, b, a) : ok(+m[3]!, a, b);
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : ok(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
function ok(y: number, mo: number, d: number) {
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  // APP-527 QA I3: a real calendar day only ("2026-02-31" used to roll over to 3 March on the server).
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "$1,234.50", "1.234,50 €", "-12.00", "(15.00)" → positive number (sign handled by the import kind). */
export function parseAmount(raw: string): number | null {
  let v = raw.replace(/[^\d.,()-]/g, "");
  if (!v) return null;
  v = v.replace(/[()-]/g, "");
  const lastComma = v.lastIndexOf(",");
  const lastDot = v.lastIndexOf(".");
  if (lastComma > lastDot) v = v.replace(/\./g, "").replace(",", ".");
  else v = v.replace(/,/g, "");
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Line (1-based) where a quoted field starts and is never closed, or null (APP-520 QA M3). `parseCsv` would read the rest
 * of the file into that one field; the import shows this line as an error and reads only the lines before it.
 */
export function unclosedQuoteLine(text: string): number | null {
  const t = text.replace(/^﻿/, "");
  let line = 1;
  let openedAt = 0;
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (ch === "\n") line++;
    if (q) {
      if (ch === '"' && t[i + 1] === '"') i++;
      else if (ch === '"') q = false;
    } else if (ch === '"') {
      q = true;
      openedAt = line;
    }
  }
  return q ? openedAt : null;
}
