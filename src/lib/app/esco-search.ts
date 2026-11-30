/**
 * APP-550 · Search and suggestions over the ESCO classification (European Commission, CC BY 4.0, v1.2.1).
 *
 * Pure functions over the compact dataset built by `scripts/esco/derive.py` (`data/esco-derived/esco.json.gz`); the
 * server loader is `esco.ts`. Kept in memory on the server (≈8 MB once, read-only reference data): faster than SQL for
 * accent-insensitive "starts with / contains" in pt, en and es, and nothing to import into the database on deploy.
 */
export type EscoLocale = "pt" | "en" | "es";
export type EscoKind = "occupation" | "skill";

/** [uuid, isco|kind, pt, en, es, alt] as stored in the file. */
type Row = [string, string, string, string, string, string];
export type EscoFile = { version: string; occupations: Row[]; skills: Row[]; rel: Record<string, [number[], number[]]> };

export type EscoItem = { id: string; label: string; en: string; kind: EscoKind; knowledge?: boolean };

/** Attribution required by the licence, shown wherever ESCO data is shown. */
export const ESCO_ATTRIBUTION: Record<EscoLocale, string> = {
  pt: "Este serviço utiliza a classificação ESCO da Comissão Europeia.",
  en: "This service uses the ESCO classification of the European Commission.",
  es: "Este servicio utiliza la clasificación ESCO de la Comisión Europea.",
};

export const escoLocale = (l: string): EscoLocale => (l === "pt" || l === "es" ? l : "en");

/** Case- and accent-insensitive form used for matching. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const COL: Record<EscoLocale, 2 | 3 | 4> = { pt: 2, en: 3, es: 4 };
/** Short words ignored when every word must match. */
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "em", "of", "and", "the", "in", "y", "del", "la", "el", "para", "for"]);

type Indexed = { rows: Row[]; folded: string[][]; ids: Map<string, number> };
export type EscoIndex = { file: EscoFile; occ: Indexed; sk: Indexed };

function index(rows: Row[]): Indexed {
  return {
    rows,
    // [pt, en, es, alt] folded once.
    folded: rows.map((r) => [fold(r[2]), fold(r[3]), fold(r[4]), fold(r[5])]),
    ids: new Map(rows.map((r, i) => [r[0], i])),
  };
}

export function buildIndex(file: EscoFile): EscoIndex {
  return { file, occ: index(file.occupations), sk: index(file.skills) };
}

function item(r: Row, kind: EscoKind, l: EscoLocale): EscoItem {
  return { id: r[0], label: r[COL[l]], en: r[3], kind, ...(kind === "skill" ? { knowledge: r[1] === "k" } : {}) };
}

/**
 * Rank: label in the person's language starts with the query (0) < a word of it starts with the query (1) < label in
 * another language starts with it (2) < contains (3) < an alternative label contains it (4). Ties: shorter label first.
 */
export function search(ix: EscoIndex, kind: EscoKind, query: string, locale: string, limit = 8): EscoItem[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const l = escoLocale(locale);
  const own = COL[l] - 2;
  const t = kind === "occupation" ? ix.occ : ix.sk;
  const words = q.split(" ").filter((w) => w.length >= 2 && !STOP.has(w));
  const hits: { i: number; rank: number; len: number }[] = [];
  for (let i = 0; i < t.rows.length; i++) {
    const f = t.folded[i];
    const mine = f[own];
    let rank = -1;
    if (mine.startsWith(q)) rank = 0;
    else if (mine.includes(` ${q}`) || mine.includes(`/${q}`)) rank = 1;
    else if (f[0].startsWith(q) || f[1].startsWith(q) || f[2].startsWith(q)) rank = 2;
    else if (mine.includes(q) || f[0].includes(q) || f[1].includes(q) || f[2].includes(q)) rank = 3;
    else if (f[3].includes(q)) rank = 4;
    // Every word of the query somewhere in the labels ("gestão equipas" → "gestão de equipas").
    else if (words.length > 1 && words.every((w) => f.some((x) => x.includes(w)))) rank = 5;
    if (rank >= 0) hits.push({ i, rank, len: mine.length });
  }
  hits.sort((a, b) => a.rank - b.rank || a.len - b.len);
  return hits.slice(0, limit).map((h) => item(t.rows[h.i], kind, l));
}

/** Labels for saved ids (occupations or skills), in the person's language. Unknown ids are skipped. */
export function byIds(ix: EscoIndex, kind: EscoKind, ids: string[], locale: string): EscoItem[] {
  const l = escoLocale(locale);
  const t = kind === "occupation" ? ix.occ : ix.sk;
  return ids.map((id) => t.ids.get(id)).filter((i): i is number => i !== undefined).map((i) => item(t.rows[i], kind, l));
}

/**
 * Skills suggested for the occupations picked (main profession + secondary areas): essential skills count 2, optional
 * 1, summed across occupations, so what several of them share comes first. Skills already chosen (by label, any
 * language) are left out. Knowledge items ("history of art") come after skills of the same weight.
 */
export function suggestSkills(ix: EscoIndex, occupationIds: string[], chosen: string[], locale: string, limit = 12): EscoItem[] {
  const l = escoLocale(locale);
  const have = new Set(chosen.map(fold));
  const weight = new Map<number, number>();
  for (const id of occupationIds) {
    const o = ix.occ.ids.get(id);
    if (o === undefined) continue;
    const rel = ix.file.rel[String(o)];
    if (!rel) continue;
    for (const s of rel[0]) weight.set(s, (weight.get(s) ?? 0) + 2);
    for (const s of rel[1]) weight.set(s, (weight.get(s) ?? 0) + 1);
  }
  return [...weight.entries()]
    .filter(([s]) => {
      const f = ix.sk.folded[s];
      return !have.has(f[0]) && !have.has(f[1]) && !have.has(f[2]);
    })
    .sort((a, b) => b[1] - a[1] || Number(ix.sk.rows[a[0]][1] === "k") - Number(ix.sk.rows[b[0]][1] === "k") || ix.sk.rows[a[0]][COL[l]].length - ix.sk.rows[b[0]][COL[l]].length)
    .slice(0, limit)
    .map(([s]) => item(ix.sk.rows[s], "skill", l));
}
