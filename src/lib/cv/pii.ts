/**
 * APP-556 B2 · ONE place that finds and removes personal contact data from free text, used for every AI kind and every
 * free-text field before anything leaves the server (CV text, job-prep note, profile fields, guided answers, gap answers),
 * and again by the VPS worker before it sends a request. Dependency-free on purpose: the worker imports it as is.
 *
 * Catches:
 * - e-mails, also written as "joao at gmail dot com" / "joao (arroba) gmail ponto com";
 * - phone numbers: 9+ digits with or without spaces, dots, dashes or brackets (PT "912345678", "912 345 678",
 *   "+351 912 345 678", "00351…", international "+44 20 7946 0958"), while date ranges ("2019 - 2024") survive;
 * - links with or without http/www: "linkedin.com/in/…", "github.com/…", bare domains ("joaosilva.dev"), social handles
 *   ("@joaosilva");
 * - addresses, as far as is reasonable: a street word with a number on the same line, PT postal codes (1000-123);
 * - national ID shapes (NIF/DNI, CPF, Aadhaar);
 * - the account's own name, when given (the CV format has no name field, but a name can be typed into a summary or a note).
 */
export type PiiKind = "email" | "phone" | "link" | "address" | "id" | "name";

const TLD = "com|net|org|io|me|dev|app|ai|co|pt|es|br|mx|ar|cl|uk|ie|de|fr|it|nl|be|ch|eu|info|biz|xyz|online|site|page|link|pro|tech|studio|design";
const PATTERNS: { kind: PiiKind; re: RegExp; test?: (m: string) => boolean }[] = [
  { kind: "email", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { kind: "email", re: /\b[\w.+-]{2,}\s*[([]?\s*(?:at|arroba)\s*[)\]]?\s*[\w-]{2,}\s*[([]?\s*(?:dot|ponto|punto|point)\s*[)\]]?\s*[a-z]{2,6}\b/gi },
  { kind: "link", re: /\bhttps?:\/\/\S+|\bwww\.\S+/gi },
  { kind: "link", re: /\b(?:linkedin|github|gitlab|behance|dribbble|twitter|x|instagram|facebook|tiktok|medium|youtube)\.com\/\S*/gi },
  { kind: "link", re: new RegExp(`\\b(?:[a-z0-9-]+\\.)+(?:${TLD})\\b(?:\\/\\S*)?`, "gi") },
  { kind: "link", re: /(?:^|[\s(])@[A-Za-z0-9_.]{3,30}\b/g },
  { kind: "id", re: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g },
  { kind: "id", re: /\b\d{4}\s?\d{4}\s?\d{4}\b/g },
  { kind: "id", re: /\b\d{7,8}[-\s]?[A-Z]\b/g },
  { kind: "phone", re: /(?:\+|\b00)\d{1,3}[\s.()-]*\d[\d\s.()-]{6,}\d/g, test: (m) => m.replace(/\D/g, "").length >= 9 },
  // 9+ digits in one number; separators allowed, but a range of years ("2019 - 2024", "2016-2018") has only 8.
  { kind: "phone", re: /\(?\b\d[\d\s.()-]{7,}\d\b/g, test: (m) => m.replace(/\D/g, "").length >= 9 && !/^\d{4}\s*[-–]\s*\d{4}$/.test(m.trim()) },
  { kind: "address", re: /\b\d{4}-\d{3}\b/g },
];
// Street words that rarely mean anything else in a CV ("drive", "flat", "largo", "andar" are left out on purpose).
const STREET = /\b(?:rua|travessa|praça|praca|estrada|calle|carrer|plaza|street|road|avenue|boulevard|apartamento|plot no)\b|\b(?:av|avda|rd|blvd|apt)\.|\bavenida\b/i;

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Name check: the full name, or first + last name together (accents and case ignored). One-word names are not checked. */
function nameHits(text: string, names: string[]): boolean {
  const t = ` ${fold(text).replace(/[^a-z0-9]+/g, " ")} `;
  for (const n of names) {
    const parts = fold(n).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((p) => p.length >= 2);
    if (parts.length < 2) continue;
    if (t.includes(` ${parts.join(" ")} `) || t.includes(` ${parts[0]} ${parts[parts.length - 1]} `)) return true;
  }
  return false;
}

/** The first kind of personal data found in `text`, or null. */
export function findPII(text: string, opts: { names?: (string | null | undefined)[] } = {}): PiiKind | null {
  if (!text) return null;
  for (const p of PATTERNS) {
    for (const m of text.matchAll(new RegExp(p.re.source, p.re.flags))) if (!p.test || p.test(m[0])) return p.kind;
  }
  if (text.split("\n").some((l) => /\d/.test(l) && STREET.test(l) && l.length < 160)) return "address";
  const names = (opts.names ?? []).filter((n): n is string => !!n && n.trim().length > 0);
  if (names.length && nameHits(text, names)) return "name";
  return null;
}

/** Same rules, removing what they find (used where text must still be shown, never to "clean" text for the AI). */
export function redactPII(text: string): string {
  let out = text;
  for (const p of PATTERNS) out = out.replace(new RegExp(p.re.source, p.re.flags), (m) => (!p.test || p.test(m) ? "" : m));
  return out
    .split("\n")
    .map((l) => (/\d/.test(l) && STREET.test(l) && l.length < 160 ? "" : l))
    .join("\n")
    .replace(/[ \t]{2,}/g, " ");
}

/** Every string inside a value (objects, arrays), for checking a whole payload field by field. */
export function stringsIn(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stringsIn(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => stringsIn(x, out));
  return out;
}

/** The first personal data found in any string of `value` (checked one string at a time, so fields never join up). */
export function findPIIIn(value: unknown, opts: { names?: (string | null | undefined)[] } = {}): PiiKind | null {
  for (const s of stringsIn(value)) {
    const k = findPII(s, opts);
    if (k) return k;
  }
  return null;
}
