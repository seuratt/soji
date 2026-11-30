import { escoIndex } from "./esco";
import { byIds, fold as foldLabel } from "./esco-search";
import { asAreas, professionScoringText } from "./profile-profession";

/**
 * APP-550 · Matching text from the detailed profile (profession twice, secondary areas once), with the English ESCO label
 * of the profession looked up from the dataset so English postings match a Portuguese label. Server only.
 */
export function professionText(p: { profession?: string | null; professionEsco?: string | null; secondaryAreas?: unknown } | null | undefined): string {
  if (!p) return "";
  const areas = asAreas(p.secondaryAreas);
  if (!p.profession && !areas.length) return "";
  let en: string | null = null;
  if (p.professionEsco) {
    try {
      en = byIds(escoIndex(), "occupation", [p.professionEsco], "en")[0]?.label ?? null;
    } catch {
      en = null;
    }
  }
  return professionScoringText(p.profession, en, areas);
}

/**
 * QA R2-B1 · The English ESCO label of a label typed by hand, only when ESCO has exactly that label: a preferred label
 * (pt, either gender, or en) or one alternative label equal to the typed text, folded. Never the "closest" occupation
 * ("Enfermeira" is not "veterinary nurse"); an alternative label shared by several occupations is ambiguous → null.
 */
export function exactOccupationEn(text: string | null | undefined): string | null {
  const q = foldLabel(text ?? "");
  if (q.length < 2) return null;
  try {
    const ix = escoIndex();
    for (const s of ix.sup) if (s.kind === "occupation" && s.folded.some((f) => f.split("/").map((x) => x.trim()).includes(q))) return s.labels[1];
    const alt = new Set<string>();
    for (let i = 0; i < ix.occ.rows.length; i++) {
      const [pt, en, es, alts] = ix.occ.folded[i];
      if (pt.split("/").map((x) => x.trim()).includes(q) || en === q || es.split("/").map((x) => x.trim()).includes(q)) return ix.occ.rows[i][3];
      if (alts && alts.split(" | ").includes(q)) alt.add(ix.occ.rows[i][3]);
    }
    return alt.size === 1 ? [...alt][0] : null;
  } catch {
    return null;
  }
}

const EN_QUALIFIER = /\b(responsible|for|of|in|with|specialis\w*|specializ\w*)\b/;
const enHead = (en: string) => {
  const f = foldLabel(en);
  const m = f.match(EN_QUALIFIER);
  return (m && m.index ? f.slice(0, m.index) : f).split(/[^a-z0-9]+/).filter(Boolean);
};

/** Share of the matched occupations that must name the same head noun for the fallback (Lead round 4: they agree). */
export const HEAD_AGREEMENT = 0.75;

/**
 * APP-551 round 4 · Head-noun fallback for a label typed by hand with no exact ESCO label: the ESCO occupations whose pt
 * or es preferred labels start with the typed text (whole words; then the alternative labels; then, for one long word
 * such as "Enfermagem", its first six letters against the first word of the labels). When they agree on one English head
 * noun ("nurse", "driver", "chef"), that noun only: at least HEAD_AGREEMENT of them name it ("Motorista" also reaches
 * "private chauffeur"). Disagreement → null. Used as a word only (never a concept).
 */
export function headNounFallback(text: string | null | undefined): string | null {
  const q = foldLabel(text ?? "");
  if (q.length < 3) return null;
  try {
    const ix = escoIndex();
    const starts = (l: string) => l === q || l.startsWith(`${q} `);
    const pick = (test: (pref: string[], alts: string[]) => boolean) => {
      const out: string[] = [];
      for (let i = 0; i < ix.occ.rows.length; i++) {
        const [pt, , es, alts] = ix.occ.folded[i];
        const pref = [...pt.split("/"), ...es.split("/")].map((x) => x.trim());
        if (test(pref, alts ? alts.split(" | ") : [])) out.push(ix.occ.rows[i][3]);
      }
      return out;
    };
    let ens = pick((pref) => pref.some(starts));
    if (!ens.length) ens = pick((_, alts) => alts.some(starts));
    if (!ens.length && !q.includes(" ") && q.length >= 8) {
      const stem = q.slice(0, 6);
      // Portuguese labels only here: Spanish titles of other occupations share the stem ("enfermero" anaesthetist).
      const ptPick: string[] = [];
      for (let i = 0; i < ix.occ.rows.length; i++)
        if (ix.occ.folded[i][0].split("/").some((l) => l.trim().split(" ")[0].startsWith(stem))) ptPick.push(ix.occ.rows[i][3]);
      ens = ptPick;
    }
    if (!ens.length) return null;
    const heads = ens.map(enHead).filter((h) => h.length);
    const counts = new Map<string, number>();
    for (const h of heads) {
      const last = h.at(-1)!;
      if (!counts.has(last)) counts.set(last, heads.filter((x) => x.includes(last)).length);
    }
    const [noun, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
    return noun && n / heads.length >= HEAD_AGREEMENT ? noun : null;
  } catch {
    return null;
  }
}

/** How a typed label is read for English postings: its exact ESCO label, a head noun, or only its own words. */
export function typedMatch(text: string | null | undefined): { en: string; how: "exact" | "head" } | null {
  const exact = exactOccupationEn(text);
  if (exact) return { en: exact, how: "exact" };
  const head = headNounFallback(text);
  return head ? { en: head, how: "head" } : null;
}

/**
 * APP-551 · The English ESCO label of the profession (English postings match a Portuguese profession), or null. Server
 * only. A picked ESCO occupation gives its own label; a profession typed by hand only an exact ESCO label (R2-B1) or the
 * head-noun fallback (round 4), both as words only.
 */
export function professionEnLabel(p: { profession?: string | null; professionEsco?: string | null } | null | undefined): { en: string; lookedUp: boolean } | null {
  if (!p) return null;
  try {
    if (p.professionEsco) {
      const en = byIds(escoIndex(), "occupation", [p.professionEsco], "en")[0]?.label;
      return en ? { en, lookedUp: false } : null;
    }
    const m = typedMatch(p.profession);
    return m ? { en: m.en, lookedUp: true } : null;
  } catch {
    return null;
  }
}

/** QA I4 / R2-B1 · Areas with an English label: picked ESCO ones keep theirs; free ones only an exact ESCO label (marked). */
export function areasWithEn(v: unknown) {
  return asAreas(v).map((a) => {
    if (a.en) return a;
    const en = typedMatch(a.label)?.en;
    return en ? { ...a, en, enLookedUp: true } : a;
  });
}

/**
 * The profile as the scoring reads it: with the English labels of the profession and the areas. Labels looked up for
 * typed text (`professionEnLookedUp`, `enLookedUp`) are matched as words only and never open concepts (R2-B1).
 */
export const scoringProfile = <P extends { profession?: string | null; professionEsco?: string | null; secondaryAreas?: unknown }>(p: P) => {
  const en = professionEnLabel(p);
  return { ...p, professionEn: en?.en ?? null, professionEnLookedUp: !!en?.lookedUp, secondaryAreas: areasWithEn(p.secondaryAreas) };
};
