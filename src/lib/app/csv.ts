/**
 * CSV for exports (APP-075 and later finance exports). UTF-8 with BOM so Excel opens accents correctly, CRLF line ends,
 * every cell quoted, and cells that start with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas.
 */
const cell = (v: string | number | null | undefined) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function toCsv(header: string[], rows: (string | number | null | undefined)[][]) {
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
