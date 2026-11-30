import { escoIndex } from "./esco";
import { byIds } from "./esco-search";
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

/** APP-551 · The English ESCO label of the profession (English postings match a Portuguese profession), or null. Server only. */
export function professionEnLabel(p: { professionEsco?: string | null } | null | undefined): string | null {
  if (!p?.professionEsco) return null;
  try {
    return byIds(escoIndex(), "occupation", [p.professionEsco], "en")[0]?.label ?? null;
  } catch {
    return null;
  }
}
