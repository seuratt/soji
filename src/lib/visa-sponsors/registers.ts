/**
 * APP-553 · Official registers of visa-sponsoring companies (UK, US H-1B, NL IND, CA LMIA): name normalisation and the
 * parsers of each source file. Pure functions with tests; the files are read by scripts/visa-sponsors/import.ts.
 *
 * Matching rule (decided by Pedro, 30/11): conservative, exact normalised name only. Lower case, accents and punctuation
 * out, "&" → "and", a leading "the", and trailing legal-form words (Inc, LLC, Ltd, Limited, PLC, Corp, BV, NV, GmbH, AG,
 * SA, SAS, SARL, SRL, SpA, Lda, Ltda, Pty, LLP, LP, Co…) removed, repeatedly. Nothing else (no fuzzy matching, no
 * dropping "Group", "Holdings", "Technologies": "Acme Holdings" and "Acme" may be different employers).
 */
import { parseCsv } from "@/lib/app/csv-parse";

export type RegisterId = "uk_sponsors" | "us_h1b" | "nl_ind" | "ca_lmia";
export const REGISTER_COUNTRY: Record<RegisterId, string> = { uk_sponsors: "GB", us_h1b: "US", nl_ind: "NL", ca_lmia: "CA" };

/** One company in one register. `date`: the register's date (YYYY-MM-DD) or fiscal year / quarter ("2023", "2026Q2"). */
export type SponsorRow = { register: RegisterId; country: string; name: string; nameNorm: string; city: string | null; date: string; count: number | null };

const LEGAL = new Set([
  "inc", "incorporated", "llc", "lc", "ltd", "limited", "plc", "corp", "corporation", "co", "company", "bv", "nv", "gmbh", "ag", "sa", "sas", "sarl",
  "srl", "spa", "lda", "ltda", "pty", "llp", "lp", "pc", "pllc", "ulc", "se", "oy", "ab", "as", "aps", "kg", "ug", "sl", "slu", "doo", "kft", "sp z oo", "zoo",
  "ou", "oue", "sro", "spol s r o", "bvba", "nv sa", "ehf", "kk",
]);

export function normalizeCompany(name: string): string {
  let s = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+t\/a\s+.*$/i, "") // "Everest Kitchen Ltd T/A Gurkha Swindon" → the legal name
    .replace(/&/g, " and ")
    .replace(/\b([a-z])\.(?=[a-z]\.)/g, "$1") // "b.v." → "bv."
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the\s+/, "");
  // Trailing legal forms, one word (or "sp z oo") at a time, never the whole name.
  for (let changed = true; changed; ) {
    changed = false;
    const words = s.split(" ");
    for (const n of [3, 2, 1]) {
      if (words.length <= n) continue;
      const tail = words.slice(-n).join(" ");
      if (LEGAL.has(tail) || (n === 1 && LEGAL.has(tail.replace(/\s/g, "")))) {
        s = words.slice(0, -n).join(" ");
        changed = true;
        break;
      }
    }
  }
  return s.slice(0, 191);
}

/**
 * One-word names that are ordinary words (round 2, Lead item 9): another company with the same word is likely ("Ramp" ⇄
 * "The Ramp", "Engine" ⇄ "ENGINE LLC"), so they match only in the register's city. Distinctive one-word names (Klaviyo,
 * Spotify, Algolia) match without a city. Small built-in list from the local samples and common English / Portuguese /
 * Spanish words that are company names; extend it when a sample shows a new one.
 */
export const COMMON_WORDS = new Set(
  ("ramp engine ahead plaid braze kong apple amazon square block stripe ring nest box drop dropbox slack notion figma canva gusto " +
    "brex mercury rippling deel remote vanta modern merge loop pilot signal focus pulse spark bolt lime bird wave tide orbit atlas " +
    "summit vertex apex zenith nova sage alpha beta delta gamma omega prime core edge peak bright clear blue green red black white " +
    "global united general national american international digital smart data cloud tech labs studio works group partners solutions " +
    "systems services consulting capital ventures health care medical energy power water food home city metro urban grand royal " +
    "first one zero unity harmony horizon frontier pioneer liberty freedom phoenix eagle falcon lion tiger fox wolf bear rocket " +
    "mosaic canvas compass anchor beacon bridge harbor haven oasis spring river ocean forest mountain sun moon star sky earth fire " +
    "phil rise hive flow path link lead way well good best true pure simple open next new now plus max pro go up hub nexus").split(" "),
);

/**
 * The match key of a company: its normalised name, and whether it is a single ordinary word that needs the same city
 * (`sameEmployer`). A register without cities (IND) never matches an ordinary one-word name.
 */
export function matchKey(company: string): { name: string; oneWord: boolean } | null {
  const name = normalizeCompany(company);
  return name ? { name, oneWord: !name.includes(" ") && COMMON_WORDS.has(name) } : null;
}
const foldCity = (c: string | null | undefined) => (c ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
/** Round 2 N5: the cities must be equal after normalisation ("New York Mills" is not "New York"). */
export function sameEmployer(key: { oneWord: boolean }, registerCity: string | null | undefined, roleCity: string | null | undefined): boolean {
  if (!key.oneWord) return true;
  const a = foldCity(registerCity);
  return !!a && a === foldCity(roleCity);
}

/** UK routes that sponsor ordinary jobs (Lead decision 01/12): Skilled Worker and the Global Business Mobility work routes. */
export const UK_WORK_ROUTES = /^(skilled worker|global business mobility: (senior or specialist worker|graduate trainee|uk expansion worker|service supplier|secondment worker)|tier 2 general|intra[- ]company)/i;

const header = (rows: string[][]) => (rows[0] ?? []).map((h) => h.trim().toLowerCase());
const col = (h: string[], ...names: string[]) => {
  for (const n of names) {
    const i = h.findIndex((x) => x === n.toLowerCase());
    if (i >= 0) return i;
  }
  for (const n of names) {
    const i = h.findIndex((x) => x.includes(n.toLowerCase()));
    if (i >= 0) return i;
  }
  return -1;
};
const num = (v: string | undefined) => {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const row = (register: RegisterId, name: string, city: string | null, date: string, count: number | null): SponsorRow | null => {
  const nameNorm = normalizeCompany(name);
  return nameNorm ? { register, country: REGISTER_COUNTRY[register], name: name.trim().slice(0, 300), nameNorm, city: city?.trim() || null, date, count } : null;
};

/** UK "Register of licensed sponsors: workers" CSV (Organisation Name, Town/City, County, Type & Rating, Route). One row per organisation and route; kept once per organisation. */
export function parseUkRegister(csv: string, date: string): SponsorRow[] {
  const rows = parseCsv(csv.replace(/^﻿/, ""));
  const h = header(rows);
  const iName = col(h, "organisation name");
  const iCity = col(h, "town/city", "town");
  const iRoute = col(h, "route");
  if (iName < 0) throw new Error("UK register: no 'Organisation Name' column");
  const seen = new Map<string, SponsorRow>();
  for (const r of rows.slice(1)) {
    // Religious, sports, creative, charity, seasonal and exchange routes do not sponsor ordinary jobs.
    if (iRoute >= 0 && !UK_WORK_ROUTES.test(String(r[iRoute] ?? "").trim())) continue;
    const x = r[iName] ? row("uk_sponsors", r[iName], iCity >= 0 ? r[iCity] : null, date, null) : null;
    if (x && !seen.has(x.nameNorm)) seen.set(x.nameNorm, x);
  }
  return [...seen.values()];
}

/**
 * USCIS H-1B Employer Data Hub export (Fiscal Year, Employer, Initial Approval, Continuing Approval, …, City, State). One row
 * per employer, summed over the file's rows; `count` = initial + continuing approvals; `date` = the fiscal year.
 */
export function parseUsH1b(csv: string): SponsorRow[] {
  const rows = parseCsv(csv.replace(/^﻿/, ""));
  const h = header(rows);
  const iYear = col(h, "fiscal year");
  const iName = col(h, "employer");
  const iInit = col(h, "initial approval", "initial approvals");
  const iCont = col(h, "continuing approval", "continuing approvals");
  const iCity = col(h, "petitioner city", "city");
  if (iName < 0 || iYear < 0) throw new Error("H-1B export: no 'Employer' / 'Fiscal Year' column");
  const by = new Map<string, SponsorRow>();
  for (const r of rows.slice(1)) {
    const name = r[iName];
    if (!name) continue;
    const n = (iInit >= 0 ? num(r[iInit]) : 0) + (iCont >= 0 ? num(r[iCont]) : 0);
    const year = String(r[iYear] ?? "").trim();
    const x = row("us_h1b", name, iCity >= 0 ? r[iCity] : null, year, n);
    if (!x) continue;
    const key = `${x.nameNorm}|${year}`;
    const cur = by.get(key);
    if (cur) cur.count = (cur.count ?? 0) + n;
    else by.set(key, x);
  }
  return [...by.values()].filter((x) => (x.count ?? 0) > 0);
}

/**
 * IND public register (Work): each row is `<th scope="row">organisation</th><td>KvK number</td>` (fixed 01/12: the name is in
 * a row header). The register's own date is in the page ("updated on 3 November 2026"); `fallbackDate` when it is missing.
 */
export function parseNlRegister(html: string, fallbackDate: string): SponsorRow[] {
  const date = nlRegisterDate(html) ?? fallbackDate;
  const out = new Map<string, SponsorRow>();
  const text = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t[hd]>/gi)].filter((m) => !/scope="col"/i.test(m[2])).map((m) => text(m[3]));
    if (cells.length < 2 || !cells[0] || !/^\d{6,9}$/.test(cells[1].replace(/\s/g, ""))) continue;
    const x = row("nl_ind", cells[0].replace(/^"|"(?=\s)/g, ""), null, date, null);
    if (x && !out.has(x.nameNorm)) out.set(x.nameNorm, x);
  }
  return [...out.values()];
}
const MONTHS: Record<string, string> = { january: "01", february: "02", march: "03", april: "04", may: "05", june: "06", july: "07", august: "08", september: "09", october: "10", november: "11", december: "12" };
export function nlRegisterDate(html: string): string | null {
  const m = /updated on (\d{1,2}) ([A-Za-z]+) (\d{4})/i.exec(html);
  const mm = m ? MONTHS[m[2].toLowerCase()] : undefined;
  return m && mm ? `${m[3]}-${mm}-${m[1].padStart(2, "0")}` : null;
}

/**
 * ESDC positive LMIA employers (one quarter per file, rows from the first sheet): Employer, Address, Province/Territory,
 * Program Stream, Occupation, Approved LMIAs, Approved Positions. The title rows above the header are skipped (the header is
 * the first row with an "Employer" cell). `count` = approved positions summed per employer; `date` = the quarter.
 */
export function parseCaLmia(rows: string[][], quarter: string): SponsorRow[] {
  const at = rows.findIndex((r) => r.some((c) => String(c).trim().toLowerCase() === "employer"));
  if (at < 0) throw new Error("LMIA file: no 'Employer' header");
  const h = rows[at].map((x) => String(x).trim().toLowerCase());
  const iName = col(h, "employer");
  const iPos = col(h, "approved positions", "positions");
  const iAddr = col(h, "address");
  const by = new Map<string, SponsorRow>();
  for (const r of rows.slice(at + 1)) {
    const name = String(r[iName] ?? "").trim();
    if (!name) continue;
    const n = iPos >= 0 ? num(r[iPos]) : 0;
    const city = iAddr >= 0 ? String(r[iAddr] ?? "").split(",")[0] ?? null : null;
    const x = row("ca_lmia", name, city, quarter, n);
    if (!x) continue;
    const cur = by.get(x.nameNorm);
    if (cur) cur.count = (cur.count ?? 0) + n;
    else by.set(x.nameNorm, x);
  }
  return [...by.values()];
}
