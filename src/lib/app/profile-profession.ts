/**
 * APP-550 · Detailed profile: the main profession (an ESCO occupation or free text) and up to 5 secondary areas with a
 * level ("Product Designer" + Gestão de produto · avançado, Liderança de equipas · intermédio, Desenvolvimento
 * front-end · básico). Pure helpers shared by the wizard, the Perfil and the matching.
 *
 * Where they are used (ticket log APP-550):
 * - Matching text (`professionScoringText`): the profession counts twice, the areas once (lower weight), with the
 *   English ESCO label too, so English postings match a Portuguese label.
 * - Role filter (`areaRoleSlugs`): areas and the profession add matching role types, so a designer with "Desenvolvimento
 *   front-end" also sees software roles (the engine's profession filter would otherwise drop them).
 */
export const MAX_AREAS = 5;
export const AREA_LEVELS = ["basic", "mid", "adv"] as const;
export type AreaLevel = (typeof AREA_LEVELS)[number];
export const PROFESSION_MAX_LEN = 120;
export const AREA_MAX_LEN = 120;
/** ESCO concept ids are UUIDs. */
export const ESCO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** `kind`: "o" ESCO occupation, "s" ESCO skill, "free" typed by the person. `en`: English ESCO label (matching). */
export type SecondaryArea = { label: string; level: AreaLevel; kind: "o" | "s" | "free"; esco?: string; en?: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Saved/posted areas → clean list: trimmed labels, valid level and kind, ESCO id only when valid, no repeats, at most 5. */
export function asAreas(v: unknown): SecondaryArea[] {
  if (!Array.isArray(v)) return [];
  const out: SecondaryArea[] = [];
  const seen = new Set<string>();
  for (const x of v) {
    if (!isObj(x)) continue;
    const label = str(x.label, AREA_MAX_LEN);
    if (!label) continue;
    const key = label.toLocaleLowerCase();
    if (seen.has(key)) continue;
    const level = (AREA_LEVELS as readonly string[]).includes(x.level as string) ? (x.level as AreaLevel) : "mid";
    const esco = typeof x.esco === "string" && ESCO_ID.test(x.esco) ? x.esco : undefined;
    const kind = esco && (x.kind === "o" || x.kind === "s") ? x.kind : "free";
    const en = esco ? str(x.en, AREA_MAX_LEN) || undefined : undefined;
    seen.add(key);
    out.push({ label, level, kind, ...(esco ? { esco } : {}), ...(en ? { en } : {}) });
    if (out.length >= MAX_AREAS) break;
  }
  return out;
}

/** ESCO occupations among the profession and the areas (skills are suggested from them). */
export function occupationIds(professionEsco: string | null | undefined, areas: SecondaryArea[]): string[] {
  return [...new Set([professionEsco, ...areas.filter((a) => a.kind === "o").map((a) => a.esco)].filter((x): x is string => !!x && ESCO_ID.test(x)))];
}

/** Matching text: profession twice (with its English label), each area once (label + English label). */
export function professionScoringText(profession: string | null | undefined, professionEn: string | null | undefined, areas: SecondaryArea[]): string {
  const prof = [profession, professionEn].filter((x): x is string => !!x && !!x.trim());
  const area = areas.flatMap((a) => [a.label, a.en].filter((x): x is string => !!x));
  return [...prof, ...prof, ...area].join("\n");
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Keyword → matching role type (the role slugs of the matching engine). Order matters only for readability. */
const ROLE_WORDS: [RegExp, string][] = [
  [/\b(desenvolv|develop|desarroll|program|software|front[- ]?end|back[- ]?end|full[- ]?stack|engenheir[oa] (de )?software|software engineer|ingenier[oa] de software|web)/, "software_it"],
  [/\b(design|ux|ui\b|grafic|graphic|interface)/, "design"],
  [/\b(gest[aã]o|gestor|gerente|manag|project|projet|proyect|product owner|lideran|leader|lead\b|lider|coorden|coordin|operac|operation|chefe|head of|diretor|director)/, "operations"],
  [/\b(marketing|vend|sales|comercial|seo\b|social media|redes sociais|growth|publicidad|publicidade|advertis)/, "sales_marketing"],
  [/\b(escrit|writ|redac|conteud|content|copy|jornal|journal|periodis)/, "writing"],
  [/\b(tradu[cç]|translat|interpret|locali[sz])/, "language"],
  [/\b(apoio ao cliente|atendimento|customer|support|soporte|suporte|helpdesk|servi[cç]o ao cliente)/, "support"],
  [/\b(dados|data\b|datos|qualidade|quality|calidad|\bqa\b|test|analis|analys)/, "data_qa"],
  [/\b(administra|assistente|assistant|asistente|secretar|recep[cç])/, "admin_va"],
];

/** Role types implied by the profession and the areas (deduplicated). Unknown words imply nothing. */
export function areaRoleSlugs(labels: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const raw of labels) {
    if (!raw) continue;
    const t = fold(raw);
    for (const [re, slug] of ROLE_WORDS) if (re.test(t)) out.add(slug);
  }
  return [...out];
}
