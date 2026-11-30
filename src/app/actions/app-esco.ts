"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { escoIndex } from "@/lib/app/esco";
import { byIds, resolveOccupation, search, suggestSkills, type EscoItem, type EscoKind } from "@/lib/app/esco-search";
import { asAreas, occupationIds } from "@/lib/app/profile-profession";
import { appDb } from "@/lib/app/db";
import { typedMatch } from "@/lib/app/profession-text";
import { conceptsOf } from "@/lib/app/area-concepts";

/**
 * APP-550 · ESCO search for the wizard and the Perfil (signed-in accounts, every plan). Reads the in-memory dataset only;
 * the query never reaches the database. Short or odd queries return nothing.
 */
export async function escoSearch(kind: EscoKind, query: string, locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account) return [];
  if ((kind !== "occupation" && kind !== "skill") || typeof query !== "string" || query.length > 80) return [];
  return search(escoIndex(), kind, query, locale, 8);
}

/** Areas search: occupations and skills together (an area can be either), occupations first on equal rank. */
export async function escoAreaSearch(query: string, locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account || typeof query !== "string" || query.length > 80) return [];
  const ix = escoIndex();
  return [...search(ix, "occupation", query, locale, 5), ...search(ix, "skill", query, locale, 5)].slice(0, 8);
}

/**
 * Skills suggested from the profession and the occupations among the secondary areas (ESCO relations + SOJI supplement),
 * excluding the skills already chosen. Unsaved picks on the screen are passed in (`professionEsco`, `profession`, `areas`,
 * `chosen`). V9 QA I3: a profession typed as free text is matched to the closest ESCO / SOJI occupation, and free-text
 * areas add the supplement skills of their area concepts, so a hand-typed "Product Designer" still gets design skills.
 */
export async function escoSkillSuggestions(input: { professionEsco?: string | null; profession?: string | null; areas?: unknown; chosen?: string[] }, locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account) return [];
  let professionEsco = input.professionEsco ?? null;
  let profession = typeof input.profession === "string" ? input.profession.slice(0, 120) : null;
  let areas = asAreas(input.areas);
  if (input.professionEsco === undefined && input.areas === undefined) {
    const p = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { profession: true, professionEsco: true, secondaryAreas: true } });
    professionEsco = p?.professionEsco ?? null;
    profession = p?.profession ?? null;
    areas = asAreas(p?.secondaryAreas);
  }
  const ix = escoIndex();
  const ids = occupationIds(professionEsco, areas);
  if (!professionEsco && profession) {
    const near = resolveOccupation(ix, profession, locale);
    if (near) ids.unshift(near.id);
  }
  for (const a of areas.filter((x) => x.kind === "free")) {
    const near = resolveOccupation(ix, a.label, locale);
    if (near && !ids.includes(near.id)) ids.push(near.id);
  }
  const chosen = Array.isArray(input.chosen) ? input.chosen.filter((x): x is string => typeof x === "string").slice(0, 60) : [];
  return suggestSkills(ix, ids, chosen, locale, 12, [profession, ...areas.map((a) => a.label)]);
}

/** Labels of saved ESCO ids in the person's language (Perfil view). */
export async function escoLabels(kind: EscoKind, ids: string[], locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account || !Array.isArray(ids)) return [];
  return byIds(escoIndex(), kind, ids.filter((x) => typeof x === "string").slice(0, 20), locale);
}

/**
 * APP-551 round 4 · How a profession left as free text is searched, for the one-line note under the field: the English
 * word used for English postings (exact ESCO label or head noun), or null. `concept`: the text names a function the
 * matching knows ("Product Designer"), so no "pick a suggestion" nudge is needed.
 */
export async function escoTypedHint(text: string): Promise<{ en: string | null; concept: boolean }> {
  const { account } = await currentAccess();
  if (!account || typeof text !== "string" || text.trim().length < 2 || text.length > 120) return { en: null, concept: false };
  return { en: typedMatch(text)?.en ?? null, concept: conceptsOf(text).some((c) => c !== "leadership") };
}
