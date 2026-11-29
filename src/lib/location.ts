/**
 * Job eligibility ("where can I apply from?") stored in Job.location as a short English string:
 *   "Worldwide" | "Worldwide (US-based preferred)" | "United States" |
 *   "United States, Canada, United Kingdom" | "North America, Latin America, Europe" |
 *   "United States (selected states)" | on-site/hybrid: free-text city ("Los Angeles, CA")
 * Tokens are localized at render time, so one stored value serves EN/PT/ES.
 */

import { TAXONOMY_EXTRA } from "./i18n-extra";

type L = { en: string; pt: string; es: string; fr?: string; de?: string; it?: string; hi?: string };

const REGIONS: Record<string, { name: L; countries: string[] }> = {
  "north america": {
    name: { en: "North America", pt: "América do Norte", es: "Norteamérica" },
    countries: ["United States", "Canada"],
  },
  "latin america": {
    name: { en: "Latin America", pt: "América Latina", es: "Latinoamérica" },
    countries: ["Mexico", "Brazil", "Argentina", "Chile", "Colombia", "Peru", "Uruguay", "Paraguay", "Bolivia", "Ecuador", "Venezuela", "Costa Rica", "Panama", "Guatemala", "Dominican Republic"],
  },
  "latin america and the caribbean": {
    name: { en: "Latin America and the Caribbean", pt: "América Latina e Caribe", es: "Latinoamérica y el Caribe" },
    countries: ["Mexico", "Brazil", "Argentina", "Chile", "Colombia", "Peru", "Uruguay", "Paraguay", "Bolivia", "Ecuador", "Venezuela", "Costa Rica", "Panama", "Guatemala", "Dominican Republic", "Jamaica", "Trinidad and Tobago"],
  },
  europe: {
    name: { en: "Europe", pt: "Europa", es: "Europa" },
    countries: ["Austria", "Belgium", "Bulgaria", "Croatia", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland", "United Kingdom"],
  },
  "western europe": {
    name: { en: "Western Europe", pt: "Europa Ocidental", es: "Europa Occidental" },
    countries: ["Austria", "Belgium", "France", "Germany", "Ireland", "Luxembourg", "Netherlands", "Switzerland", "United Kingdom"],
  },
  oceania: {
    name: { en: "Oceania", pt: "Oceânia", es: "Oceanía" },
    countries: ["Australia", "New Zealand"],
  },
  "middle east & africa": {
    name: { en: "Middle East & Africa", pt: "Médio Oriente e África", es: "Oriente Medio y África" },
    countries: [],
  },
};

const NOTES: Record<string, L> = {
  "us-based preferred": { en: "US-based preferred", pt: "preferência por candidatos nos EUA", es: "se prefiere residir en EE. UU." },
  "selected states": { en: "selected states", pt: "estados selecionados", es: "estados seleccionados" },
  "travel required": { en: "travel required", pt: "requer viagens", es: "requiere viajes" },
  "optional sf office": { en: "optional San Francisco office", pt: "escritório em São Francisco opcional", es: "oficina opcional en San Francisco" },
};

const WORLDWIDE: L = { en: "Worldwide", pt: "Todo o mundo", es: "Todo el mundo" };

// FR/DE/IT texts generated in i18n-extra.ts.
for (const [key, texts] of Object.entries(TAXONOMY_EXTRA.regions)) {
  if (REGIONS[key]) Object.assign(REGIONS[key].name, texts);
}
for (const [key, texts] of Object.entries(TAXONOMY_EXTRA.notes)) {
  if (NOTES[key]) Object.assign(NOTES[key], texts);
}
Object.assign(WORLDWIDE, TAXONOMY_EXTRA.worldwide);

const ALIASES: Record<string, string> = { uk: "GB", "united kingdom": "GB", us: "US", usa: "US", "u.s.": "US", uae: "AE", can: "CA" };

/**
 * Deprecated or exceptionally reserved ISO 3166 codes that Intl still names, mapped to the current code. Intl gives both the
 * old and the new code the same English name ("France" for FR and FX), so a name lookup must never return the old one, and codes
 * already stored with an old value are read as the current one (QA FINAL_2 F-1).
 */
export const CANONICAL_CODE: Readonly<Record<string, string>> = {
  FX: "FR", SU: "RU", YU: "RS", CS: "RS", DD: "DE", DY: "BJ", HV: "BF", TP: "TL", ZR: "CD", BU: "MM",
  NH: "VU", RH: "ZW", VD: "VN", YD: "YE", AN: "CW", UK: "GB",
};

/** The current ISO code for a stored or parsed one ("FX" → "FR"); other values unchanged (upper-cased when they are codes). */
export function canonicalCode(code: string): string {
  const c = code.trim();
  const up = c.toUpperCase();
  return /^[A-Z]{2}$/.test(up) ? CANONICAL_CODE[up] ?? up : c;
}

/** A stored code list with old codes replaced and duplicates removed (["FX", "FR", "DE"] → ["FR", "DE"]). */
export function canonicalCodes(codes: string[]): string[] {
  return [...new Set(codes.map(canonicalCode))];
}

/** A current code and the old codes stored for it ("FR" → ["FR", "FX"]), for database filters until the backfill has run. */
export function storedCodesOf(code: string): string[] {
  const c = canonicalCode(code);
  return [c, ...Object.entries(CANONICAL_CODE).filter(([, to]) => to === c).map(([from]) => from)];
}

let reverse: Map<string, string> | null = null;
export function countryCode(name: string): string | undefined {
  const key = name.trim().toLowerCase();
  if (ALIASES[key]) return ALIASES[key];
  if (!reverse) {
    reverse = new Map();
    const en = new Intl.DisplayNames(["en"], { type: "region" });
    const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (const a of A) {
      for (const b of A) {
        const code = a + b;
        try {
          const n = en.of(code);
          // Old codes share their name with the current one; only the current code may answer a name.
          if (n && n !== code && !CANONICAL_CODE[code]) reverse.set(n.toLowerCase(), code);
        } catch {
          /* invalid region code */
        }
      }
    }
  }
  return reverse.get(key);
}

function pick(l: L, locale: string) {
  return l[locale as keyof L] ?? l.en;
}

function splitTopLevel(s: string) {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.filter(Boolean).flatMap(splitConjunctions);
}

/** A country (by name or alias) or a known region such as "Europe" or "Latin America and the Caribbean". */
const isPlace = (s: string) => {
  const base = splitNote(s).base;
  return !!REGIONS[base.toLowerCase()] || !!countryCode(base);
};

/**
 * "United States or Canada", "or Canada" (after "United States, United Kingdom, or Canada"), "Spain and Portugal": the catalogue
 * writes lists with "or"/"and" too (QA D5a F5-1). A leading "or"/"and" is dropped; a token is split on " or " / " and " only
 * when every part is a known country or region, so names such as "Trinidad and Tobago" or the region "Latin America and the
 * Caribbean" stay whole.
 */
function splitConjunctions(token: string): string[] {
  const t = token.replace(/^(?:or|and|&)\s+/i, "").trim();
  if (!t || isPlace(t)) return t ? [t] : [];
  const parts = t.split(/\s+(?:or|and|&)\s+/i).map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 && parts.every(isPlace) ? parts : [t];
}

function splitNote(token: string) {
  const m = token.match(/^(.*?)\s*\((.+)\)\s*$/);
  return m ? { base: m[1].trim(), note: m[2].trim() } : { base: token.trim(), note: undefined };
}

function localizeNote(note: string, locale: string) {
  const known = NOTES[note.toLowerCase()];
  return known ? pick(known, locale) : note;
}

function localizeToken(token: string, locale: string) {
  const { base, note } = splitNote(token);
  const key = base.toLowerCase();
  let label = base;
  const region = REGIONS[key];
  if (region) label = pick(region.name, locale);
  else {
    const code = countryCode(base);
    if (code) {
      try {
        label = new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? base;
      } catch {
        label = base;
      }
    }
  }
  return note ? `${label} (${localizeNote(note, locale)})` : label;
}

export type LocationInfo = {
  /** true when anyone can apply */
  worldwide: boolean;
  /** localized, full ("United States, Canada") */
  label: string;
  /** localized, compact for cards ("United States, Canada +2") */
  shortLabel: string;
  /** English country names for schema.org applicantLocationRequirements (regions expanded) */
  countries: string[];
  /** Countries named explicitly in the location (not just implied by a region such as "Europe"). */
  explicitCountries: string[];
};

/**
 * ISO codes of the countries a location line names, with the same splitting as describeLocation (commas, "or", "and"), for
 * on-site lines such as "Austin, TX, United States" where only the country parts are kept. The one shared parser (QA D2 F-1).
 */
export function placeCountryCodes(text: string): string[] {
  const codes = splitTopLevel((text ?? "").trim()).map((t) => countryCode(splitNote(t).base));
  return [...new Set(codes.filter((c): c is string => !!c))];
}

export function describeLocation(location: string, remote: boolean, locale: string): LocationInfo {
  const raw = (location ?? "").trim();
  if (!remote) {
    // on-site / hybrid: the stored text is a place, not an eligibility list
    return { worldwide: false, label: raw, shortLabel: raw, countries: [], explicitCountries: [] };
  }
  const tokens = splitTopLevel(raw);
  const first = tokens[0] ? splitNote(tokens[0]) : { base: "Worldwide", note: undefined };
  if (!raw || first.base.toLowerCase() === "worldwide") {
    const note = first.note ? ` (${localizeNote(first.note, locale)})` : "";
    const label = `${pick(WORLDWIDE, locale)}${note}`;
    return { worldwide: true, label, shortLabel: label, countries: [], explicitCountries: [] };
  }
  const labels = tokens.map((t) => localizeToken(t, locale));
  const countries = new Set<string>();
  const explicit = new Set<string>();
  for (const t of tokens) {
    const { base } = splitNote(t);
    const region = REGIONS[base.toLowerCase()];
    if (region) region.countries.forEach((c) => countries.add(c));
    else if (base) {
      countries.add(base);
      explicit.add(base);
    }
  }
  const shortLabel =
    labels.length > 3 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
  return { worldwide: false, label: labels.join(", "), shortLabel, countries: [...countries], explicitCountries: [...explicit] };
}
