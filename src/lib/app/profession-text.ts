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

/**
 * APP-551 · The English ESCO label of the profession (English postings match a Portuguese profession), or null. Server
 * only. A picked ESCO occupation gives its own label; a profession typed by hand only an exact ESCO label (R2-B1).
 */
export function professionEnLabel(p: { profession?: string | null; professionEsco?: string | null } | null | undefined): { en: string; lookedUp: boolean } | null {
  if (!p) return null;
  try {
    if (p.professionEsco) {
      const en = byIds(escoIndex(), "occupation", [p.professionEsco], "en")[0]?.label;
      return en ? { en, lookedUp: false } : null;
    }
    const en = exactOccupationEn(p.profession);
    return en ? { en, lookedUp: true } : null;
  } catch {
    return null;
  }
}

/** QA I4 / R2-B1 · Areas with an English label: picked ESCO ones keep theirs; free ones only an exact ESCO label (marked). */
export function areasWithEn(v: unknown) {
  return asAreas(v).map((a) => {
    if (a.en) return a;
    const en = exactOccupationEn(a.label);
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
