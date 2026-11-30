import { countryCode, describeLocation } from "@/lib/location";

/**
 * Facts of the App v2 job row (APP-515, PLANO_REDESIGN_UX_UI.md §6 Vagas).
 * - `jobWhere`: the region where the role is open. Every SOJI role is remote (the page says "Vagas remotas"), so a remote
 *   role shows only the region: "Mundo", "Reino Unido", "Áustria, Bélgica +109" (Lead decision 26/11, deviates from spec
 *   item 1, which had "Remoto · Mundo"). A role that is not remote gets the mode in front: "Presencial · Porto" (the
 *   data has no hybrid flag, so every non-remote role reads "Presencial").
 *   Tokens come from the same parser as eligibility and the public site (`describeLocation`); country names are
 *   localised here with the App's regional locale (pt-PT, es-ES), because the shared parser uses Intl "pt" (pt-BR:
 *   "Estônia"). Public pages are not touched. Repeated names are shown once; more than 3 → "A, B +N", with the full list
 *   in `full` (for a tooltip). A worldwide note in the ad stays for the panel.
 * - `isFreshJob`: the "Nova" chip, published less than 72 h ago.
 */
export const FRESH_HOURS = 72;

export type WhereCopy = { world: string; onsite: string; /** APP-549: Worldwide hybrid roles ("Híbrido · Lisboa"). */ hybrid?: string };
export type JobWhere = { label: string; full: string | null };

const TAG: Record<string, string> = { en: "en", pt: "pt-PT", es: "es-ES" };
const stripNote = (s: string) => s.replace(/\s*\(.*\)\s*$/, "").trim();

// QA M6: one formatter per locale for the whole list, not one per country token.
const DISPLAY = new Map<string, Intl.DisplayNames>();
export function regionName(code: string, locale: string): string | null {
  const tag = TAG[locale] ?? "en";
  try {
    let d = DISPLAY.get(tag);
    if (!d) DISPLAY.set(tag, (d = new Intl.DisplayNames([tag], { type: "region" })));
    return d.of(code) ?? null;
  } catch {
    return null;
  }
}

// QA M2 (APP-517): one ad token can name several places: "United States or Canada", "UK and Ireland", "Spain/Portugal".
const JOIN = /\s+(or|and)\s+|\s*\/\s*/i;
const LIST = new Map<string, Intl.ListFormat>();
function joinNames(names: string[], type: "disjunction" | "conjunction", locale: string): string {
  const tag = TAG[locale] ?? "en";
  try {
    const k = `${tag}:${type}`;
    let f = LIST.get(k);
    if (!f) LIST.set(k, (f = new Intl.ListFormat(tag, { type, style: "long" })));
    return f.format(names);
  } catch {
    return names.join(", ");
  }
}

/** "United States or Canada" → "Estados Unidos ou Canadá" (pt-PT), "Estados Unidos o Canadá" (es-ES). Null when no part is a country. */
function compoundName(token: string, locale: string): string | null {
  if (!JOIN.test(token)) return null;
  const and = /\s+and\s+/i.test(token) && !/\s+or\s+|\//i.test(token);
  const parts = token.split(/\s+(?:or|and)\s+|\s*\/\s*/i).map((p) => p.trim()).filter(Boolean);
  const names = parts.map((p) => {
    const code = countryCode(p);
    return (code && regionName(code, locale)) || null;
  });
  if (names.every((n) => n === null)) return null;
  return joinNames(names.map((n, i) => n ?? parts[i]), and ? "conjunction" : "disjunction", locale);
}

export function jobWhere(job: { location?: string | null; remote?: boolean | null; workMode?: "hybrid" | "onsite" | null }, locale: string, c: WhereCopy): JobWhere {
  const remote = job.remote !== false;
  const raw = job.location ?? "";
  if (!remote) {
    const place = raw.trim();
    const mode = job.workMode === "hybrid" && c.hybrid ? c.hybrid : c.onsite;
    return { label: place ? `${mode} · ${place}` : mode, full: null };
  }
  const en = describeLocation(raw, true, "en");
  if (en.worldwide) return { label: c.world, full: null };
  const local = describeLocation(raw, true, locale);
  const enTokens = en.label.split(", ");
  const localTokens = local.label.split(", ");
  const names = enTokens.map((t, i) => {
    const clean = stripNote(t);
    const code = countryCode(clean);
    return (code && regionName(code, locale)) || compoundName(clean, locale) || stripNote(localTokens[i] ?? t);
  });
  const unique = [...new Set(names.filter(Boolean))];
  if (unique.length === 0) return { label: c.world, full: null };
  if (unique.length <= 3) return { label: unique.join(", "), full: null };
  return { label: `${unique.slice(0, 2).join(", ")} +${unique.length - 2}`, full: unique.join(", ") };
}

export function isFreshJob(createdAt: string | Date, now: Date): boolean {
  const age = now.getTime() - new Date(createdAt).getTime();
  return age >= 0 && age < FRESH_HOURS * 3_600_000;
}
