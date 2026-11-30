"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { escoIndex } from "@/lib/app/esco";
import { byIds, search, suggestSkills, type EscoItem, type EscoKind } from "@/lib/app/esco-search";
import { asAreas, occupationIds } from "@/lib/app/profile-profession";
import { appDb } from "@/lib/app/db";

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
 * Skills suggested from the profession and the occupations among the secondary areas (ESCO relations), excluding the
 * skills already chosen. Unsaved picks on the screen are passed in (`professionEsco`, `areas`, `chosen`).
 */
export async function escoSkillSuggestions(input: { professionEsco?: string | null; areas?: unknown; chosen?: string[] }, locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account) return [];
  let professionEsco = input.professionEsco ?? null;
  let areas = asAreas(input.areas);
  if (input.professionEsco === undefined && input.areas === undefined) {
    const p = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { professionEsco: true, secondaryAreas: true } });
    professionEsco = p?.professionEsco ?? null;
    areas = asAreas(p?.secondaryAreas);
  }
  const chosen = Array.isArray(input.chosen) ? input.chosen.filter((x): x is string => typeof x === "string").slice(0, 60) : [];
  return suggestSkills(escoIndex(), occupationIds(professionEsco, areas), chosen, locale, 12);
}

/** Labels of saved ESCO ids in the person's language (Perfil view). */
export async function escoLabels(kind: EscoKind, ids: string[], locale: string): Promise<EscoItem[]> {
  const { account } = await currentAccess();
  if (!account || !Array.isArray(ids)) return [];
  return byIds(escoIndex(), kind, ids.filter((x) => typeof x === "string").slice(0, 20), locale);
}
