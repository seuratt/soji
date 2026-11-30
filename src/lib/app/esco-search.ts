/**
 * APP-550 · Search and suggestions over the ESCO classification (European Commission, CC BY 4.0, v1.2.1), plus the SOJI
 * supplement (V9 QA I2: common digital roles and skills ESCO lacks — Product Designer, UX/UI, React, Figma, OKRs… —
 * curated by SOJI, never shown with the ESCO attribution).
 *
 * Pure functions over the compact dataset built by `scripts/esco/derive.py` (`data/esco-derived/esco.json.gz`); the
 * server loader is `esco.ts`. Kept in memory on the server (measured ≈23 MB after GC, V9 QA M3; raw alternative labels
 * are dropped once folded): faster than SQL for accent-insensitive word search in pt, en and es.
 *
 * Ranking (V9 QA I2), word boundaries only (never a match inside a word: "ux" is not in "luxemburguês"):
 *   0 exact label · 1 label starts with the query · 2 a word of the label starts with the query (every query word for a
 *   multi-word query) · 3 same in another language · 4 an alternative label has a word starting with the query.
 * Within a rank: the SOJI supplement first (curated, digital), then digital/tech ESCO entries when the query is tech
 * vocabulary, then shorter labels.
 */
import { SOJI_OCCUPATIONS, SOJI_SKILLS, type SojiEntry } from "./soji-terms";
import { conceptsOf } from "./area-concepts";

export type EscoLocale = "pt" | "en" | "es";
export type EscoKind = "occupation" | "skill";

/** [uuid, isco|kind, pt, en, es, alt] as stored in the file. */
type Row = [string, string, string, string, string, string];
export type EscoFile = { version: string; occupations: Row[]; skills: Row[]; rel: Record<string, [number[], number[]]> };

/** `esco: false` = a SOJI supplement entry (no ESCO attribution). */
export type EscoItem = { id: string; label: string; en: string; kind: EscoKind; knowledge?: boolean; esco: boolean };

/** Attribution required by the licence, shown wherever ESCO data is shown. */
export const ESCO_ATTRIBUTION: Record<EscoLocale, string> = {
  pt: "Este serviço utiliza a classificação ESCO da Comissão Europeia.",
  en: "This service uses the ESCO classification of the European Commission.",
  es: "Este servicio utiliza la clasificación ESCO de la Comisión Europea.",
};

export const escoLocale = (l: string): EscoLocale => (l === "pt" || l === "es" ? l : "en");

/** Case- and accent-insensitive form used for matching. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Words of a folded label (letters/digits, plus the "+#." of tool names like "c++", "c#", "next.js"). */
const words = (f: string) => f.split(/[^a-z0-9+#.]+/).filter(Boolean);

const COL: Record<EscoLocale, 2 | 3 | 4> = { pt: 2, en: 3, es: 4 };
/** Short words ignored when every word must match. */
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "em", "of", "and", "the", "in", "y", "del", "la", "el", "para", "for", "a", "o"]);

/** Tech vocabulary in a query: boosts digital ESCO entries (ISCO 25xx/35xx, 2166 designers, 2431 marketing). */
const TECH_Q = /\b(ux|ui|design|designer|develop|desenvolv|desarroll|program|software|web|front|back|full|stack|react|java|python|data|dados|datos|cloud|devops|product|produto|producto|digital|app|mobile|seo|analyt|ia|ai|ml|machine|cyber|ciber|qa|test)/;
const TECH_ISCO = /^(25|35|2166|2431|2434|1330)/;
const TECH_LABEL = /\b(software|digital|web|ict|tic|informatic|computer|computador|ordenador|data|dados|datos|user|utilizador|usuario|interface|online|programa|cloud|app|aplica)/;

type Indexed = { rows: Row[]; folded: string[][]; ids: Map<string, number> };
type Sup = { id: string; kind: EscoKind; labels: [string, string, string]; folded: [string, string, string]; concept?: string };
export type EscoIndex = { file: EscoFile; occ: Indexed; sk: Indexed; sup: Sup[]; supIds: Map<string, Sup> };

function index(rows: Row[]): Indexed {
  const folded = rows.map((r) => [fold(r[2]), fold(r[3]), fold(r[4]), fold(r[5])]);
  // M3: the raw alternative labels are never shown; keep only their folded form.
  for (const r of rows) r[5] = "";
  return { rows, folded, ids: new Map(rows.map((r, i) => [r[0], i])) };
}

function sup(entries: SojiEntry[], kind: EscoKind): Sup[] {
  return entries.map(([slug, en, pt, es, concept]) => {
    const labels: [string, string, string] = [pt ?? en, en, es ?? en];
    return { id: `soji:${slug}`, kind, labels, folded: [fold(labels[0]), fold(labels[1]), fold(labels[2])], concept };
  });
}

export function buildIndex(file: EscoFile): EscoIndex {
  const all = [...sup(SOJI_OCCUPATIONS, "occupation"), ...sup(SOJI_SKILLS, "skill")];
  return { file, occ: index(file.occupations), sk: index(file.skills), sup: all, supIds: new Map(all.map((s) => [s.id, s])) };
}

function item(r: Row, kind: EscoKind, l: EscoLocale): EscoItem {
  return { id: r[0], label: r[COL[l]], en: r[3], kind, esco: true, ...(kind === "skill" ? { knowledge: r[1] === "k" } : {}) };
}
function supItem(s: Sup, l: EscoLocale): EscoItem {
  return { id: s.id, label: s.labels[COL[l] - 2], en: s.labels[1], kind: s.kind, esco: false };
}

/** Rank of one folded label for a folded query (-1 = no word-boundary match). */
function rankLabel(label: string, q: string, qWords: string[]): number {
  if (!label) return -1;
  if (label === q) return 0;
  if (label.startsWith(q) && (label.length === q.length || /[^a-z0-9]/.test(label[q.length]) || qWords.length > 1 || q.length >= 4)) return 1;
  const w = words(label);
  if (qWords.length <= 1) return w.some((x) => x.startsWith(q)) ? 2 : -1;
  return qWords.every((qw) => w.some((x) => x.startsWith(qw))) ? 2 : -1;
}

function rankRow(f: string[], own: number, q: string, qWords: string[]): number {
  const mine = rankLabel(f[own], q, qWords);
  if (mine >= 0) return mine;
  let other = -1;
  for (let k = 0; k < 3; k++) {
    if (k === own) continue;
    const r = rankLabel(f[k], q, qWords);
    if (r >= 0 && (other < 0 || r < other)) other = r;
  }
  if (other >= 0) return 3 + Math.min(other, 1) * 0.5;
  // Alternative labels: a word starting with the query (no exact/prefix of the whole string).
  const alt = f[3];
  if (!alt) return -1;
  const w = words(alt);
  const ok = qWords.length <= 1 ? w.some((x) => x.startsWith(q)) : qWords.every((qw) => w.some((x) => x.startsWith(qw)));
  return ok ? 4 : -1;
}

/**
 * Search occupations or skills (ESCO + SOJI supplement). Short queries (< 2 characters) return nothing.
 * Tie-breaks inside a rank: supplement first, then tech entries for a tech query, then shorter labels.
 */
export function search(ix: EscoIndex, kind: EscoKind, query: string, locale: string, limit = 8): EscoItem[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const l = escoLocale(locale);
  const own = COL[l] - 2;
  const qWords = words(q).filter((w) => w.length >= 2 && !STOP.has(w));
  if (!qWords.length) qWords.push(q);
  const tech = TECH_Q.test(q);
  type Hit = { rank: number; tie: number; len: number; out: EscoItem };
  const hits: Hit[] = [];
  for (const s of ix.sup) {
    if (s.kind !== kind) continue;
    const rank = rankRow([...s.folded, ""], own, q, qWords);
    if (rank >= 0) hits.push({ rank, tie: 0, len: s.folded[own].length, out: supItem(s, l) });
  }
  const t = kind === "occupation" ? ix.occ : ix.sk;
  for (let i = 0; i < t.rows.length; i++) {
    const f = t.folded[i];
    const rank = rankRow(f, own, q, qWords);
    if (rank < 0) continue;
    const r = t.rows[i];
    const isTech = kind === "occupation" ? TECH_ISCO.test(r[1]) : TECH_LABEL.test(f[1]);
    hits.push({ rank, tie: tech && isTech ? 1 : 2, len: f[own].length, out: item(r, kind, l) });
  }
  hits.sort((a, b) => a.rank - b.rank || a.tie - b.tie || a.len - b.len);
  const seen = new Set<string>();
  const out: EscoItem[] = [];
  for (const h of hits) {
    const key = fold(h.out.label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(h.out);
    if (out.length >= limit) break;
  }
  return out;
}

/** Labels for saved ids (ESCO occupations/skills or SOJI entries), in the person's language. Unknown ids are skipped. */
export function byIds(ix: EscoIndex, kind: EscoKind, ids: string[], locale: string): EscoItem[] {
  const l = escoLocale(locale);
  const t = kind === "occupation" ? ix.occ : ix.sk;
  const out: EscoItem[] = [];
  for (const id of ids) {
    const s = ix.supIds.get(id);
    if (s) {
      if (s.kind === kind) out.push(supItem(s, l));
      continue;
    }
    const i = t.ids.get(id);
    if (i !== undefined) out.push(item(t.rows[i], kind, l));
  }
  return out;
}

/**
 * V9 QA I3 · The closest occupation for a free-text profession or area ("Product Designer" typed by hand): the first search
 * hit when it matches well (exact, prefix or every word of the label). null when nothing is close.
 */
export function resolveOccupation(ix: EscoIndex, text: string | null | undefined, locale: string): EscoItem | null {
  if (!text || fold(text).length < 2) return null;
  const q = fold(text);
  const qWords = words(q).filter((w) => w.length >= 2 && !STOP.has(w));
  const own = COL[escoLocale(locale)] - 2;
  const hit = search(ix, "occupation", text, locale, 1)[0];
  if (!hit) return null;
  const s = ix.supIds.get(hit.id);
  const f = s ? [...s.folded, ""] : ix.occ.folded[ix.occ.ids.get(hit.id) ?? -1];
  if (!f) return null;
  const rank = rankRow(f, own, q, qWords.length ? qWords : [q]);
  return rank >= 0 && rank <= 3.5 ? hit : null;
}

/**
 * Skills suggested for the occupations picked (main profession + secondary areas): ESCO essential skills count 2, optional
 * 1, summed across occupations; SOJI occupations and free-text labels contribute the supplement skills of their area
 * concepts (weight 3, curated). Skills already chosen (by label, any language) are left out. Knowledge items come after
 * skills of the same weight.
 */
export function suggestSkills(ix: EscoIndex, occupationIds: string[], chosen: string[], locale: string, limit = 12, labels: (string | null | undefined)[] = []): EscoItem[] {
  const l = escoLocale(locale);
  const have = new Set(chosen.map(fold));
  const weight = new Map<number, number>();
  const concepts = new Set<string>();
  for (const id of occupationIds) {
    const s = ix.supIds.get(id);
    if (s) {
      if (s.concept) concepts.add(s.concept);
      continue;
    }
    const o = ix.occ.ids.get(id);
    if (o === undefined) continue;
    const rel = ix.file.rel[String(o)];
    if (!rel) continue;
    for (const k of rel[0]) weight.set(k, (weight.get(k) ?? 0) + 2);
    for (const k of rel[1]) weight.set(k, (weight.get(k) ?? 0) + 1);
  }
  for (const lab of labels) for (const c of conceptsOf(lab)) concepts.add(c);
  // Round-robin across the concepts (profession first), so "Product Designer + Liderança" also suggests leadership skills.
  const groups = [...concepts].map((c) => ix.sup.filter((s) => s.kind === "skill" && s.concept === c && !s.folded.some((f) => have.has(f))));
  const sup: EscoItem[] = [];
  for (let i = 0; groups.some((g) => i < g.length); i++) for (const g of groups) if (i < g.length) sup.push(supItem(g[i], l));
  const escoItems = [...weight.entries()]
    .filter(([k]) => {
      const f = ix.sk.folded[k];
      return !have.has(f[0]) && !have.has(f[1]) && !have.has(f[2]);
    })
    .sort((a, b) => b[1] - a[1] || Number(ix.sk.rows[a[0]][1] === "k") - Number(ix.sk.rows[b[0]][1] === "k") || ix.sk.rows[a[0]][COL[l]].length - ix.sk.rows[b[0]][COL[l]].length)
    .map(([k]) => item(ix.sk.rows[k], "skill", l));
  // Curated supplement skills first (they are what digital roles list), then ESCO by weight; no repeats by label.
  const out: EscoItem[] = [];
  const seen = new Set<string>();
  for (const it of [...sup, ...escoItems]) {
    const key = fold(it.label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
    if (out.length >= limit) break;
  }
  return out;
}
