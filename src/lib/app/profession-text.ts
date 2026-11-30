import { escoIndex } from "./esco";
import { byIds, resolveOccupation } from "./esco-search";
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
 * APP-551 · The English ESCO label of the profession (English postings match a Portuguese profession), or null. Server
 * only. QA I4: a profession typed by hand takes the English label of the closest ESCO occupation when it matches well
 * ("Enfermeira" → "nurse responsible for general care"); never an invented translation.
 */
export function professionEnLabel(p: { profession?: string | null; professionEsco?: string | null } | null | undefined): string | null {
  if (!p) return null;
  try {
    if (p.professionEsco) return byIds(escoIndex(), "occupation", [p.professionEsco], "en")[0]?.label ?? null;
    return p.profession ? (resolveOccupation(escoIndex(), p.profession, "pt")?.en ?? null) : null;
  } catch {
    return null;
  }
}

/** QA I4 · The areas with an English label: picked ESCO ones keep theirs; free ones take the closest ESCO occupation's. */
export function areasWithEn(v: unknown) {
  return asAreas(v).map((a) => {
    if (a.en) return a;
    try {
      const en = resolveOccupation(escoIndex(), a.label, "pt")?.en;
      return en ? { ...a, en } : a;
    } catch {
      return a;
    }
  });
}

/** The profile as the scoring reads it: with the English labels of the profession and the areas. */
export const scoringProfile = <P extends { profession?: string | null; professionEsco?: string | null; secondaryAreas?: unknown }>(p: P) => ({ ...p, professionEn: professionEnLabel(p), secondaryAreas: areasWithEn(p.secondaryAreas) });
