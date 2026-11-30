import { countriesFromLocation, mergeCountries } from "@/lib/cv/market/eligibility";

/**
 * Clone grouping for Tech & Startups (Pedro, 2026-11-26: "no clones, no duplicates; the filters show it").
 * Many employers publish the same role once per country or city ("Software Engineer - Brazil", "… - Spain"). Those copies
 * become ONE role on SOJI: the union of their countries and regions (so every region filter still finds it) and the list of
 * per-location postings, each with its own link, shown on the role page.
 *
 * Two postings are copies when they share the company and the title without its place suffix, and their descriptions share at
 * least 60% of their words (the per-location links are all kept, so a merge never loses a posting). Different roles that only share a title (another team, another description) stay apart,
 * and language variants ("AI Trainer – German" vs "– Spanish") stay apart because the language is not a place.
 */

export type CloneInput = { id: string; company: string; title: string; location: string; countries: string[] | "worldwide"; url: string; applyUrl?: string | null; description: string; postedAt?: string | null };

export type Variant = { location: string; countries: string[]; url: string; applyUrl: string | null };

const PLACE_WORD = /^(?:(?:fully|100%)\s+)?(?:remote|hybrid|on-?site|anywhere|worldwide|global|emea|apac|latam|amer|americas|north america|south america|europe|eu|uk|us|usa|wfh|work from home|home ?based)$/i;

/** True when a title segment only names a place or a work mode ("Brazil", "Remote", "São Paulo, BR", "EMEA"). */
function isPlace(segment: string, location: string): boolean {
  const s = segment.replace(/[)\]]+$/, "").trim();
  if (!s || s.length > 60) return false;
  if (PLACE_WORD.test(s)) return true;
  if (location && location.toLowerCase().includes(s.toLowerCase()) && s.length >= 3) return true;
  const words = s.split(/\s+/);
  // A 2-letter word is a country code only when it is the whole segment and the location says it too ("… - BR" in Brazil);
  // inside a phrase, or alone without that, it is a title word ("AI Data", "Engineer - AI", not Anguilla).
  if (words.some((w) => w.replace(/[^A-Za-z]/g, "").length <= 2)) {
    if (words.length > 1) return false;
    return new RegExp(`\\b${s.replace(/[^A-Za-z]/g, "")}\\b`, "i").test(location);
  }
  const c = countriesFromLocation(s);
  // A country or city the eligibility parser recognises, and nothing else in the segment (so "German Speaker" stays a title).
  return (c === "worldwide" || c.length > 0) && words.length <= 4 && !/\b(speaker|speaking|language|native|fluent|bilingual)\b/i.test(s);
}

/** The title without trailing place / work-mode segments: "Software Engineer, AI Data - Brazil (Remote)" → "Software Engineer, AI Data". */
export function baseTitle(title: string, location = ""): string {
  let t = title.trim();
  // A whole multi-part place after a spaced dash or bar: "… - Albuquerque, NM, USA", "… | Berlin, Germany".
  const whole = /^(.*\S)\s+[-–—|]\s+([^-–—|]+)$/.exec(t);
  if (whole && whole[2].includes(",") && whole[2].length <= 60) {
    const c = countriesFromLocation(whole[2]);
    if ((c === "worldwide" || c.length > 0) && !/\b(speaker|speaking|language|native|fluent|bilingual|team|product|data)\b/i.test(whole[2])) t = whole[1].trim();
  }
  for (let i = 0; i < 4; i++) {
    const m = /^(.*\S)\s*(?:[-–—|·,:/]|\(|\[)\s*([^-–—|·,:/([]+?)\s*[)\]]?\s*$/.exec(t);
    if (!m || !isPlace(m[2], location)) break;
    t = m[1].replace(/[\s\-–—|·,:/([]+$/, "").trim();
  }
  return t || title.trim();
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Words of the description opening (accents, numbers and punctuation dropped), for the similarity check between copies. */
function wordSet(description: string): Set<string> {
  return new Set(norm(description).replace(/[^a-z]+/g, " ").split(" ").filter((w) => w.length >= 3).slice(0, 400));
}

/** Share of words two descriptions have in common (Jaccard). Copies differ only by a city, an office or a pay line. */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let common = 0;
  for (const w of a) if (b.has(w)) common++;
  return common / (a.size + b.size - common);
}

/** True when two descriptions are close enough to be copies of one posting (used by the Workday reader). */
export const sameDescription = (a: string, b: string) => similarity(wordSet(a), wordSet(b)) >= CLONE_SIMILARITY;

/** Copies must share this much of their description. Measured 2026-11-26: same-title postings below 0.6 are other teams or roles. */
export const CLONE_SIMILARITY = 0.6;

/** Same company and same title once the place is removed: the first test for two postings being copies. */
export function cloneKey(j: CloneInput): string {
  return [norm(j.company).replace(/[^a-z0-9]+/g, ""), norm(baseTitle(j.title, j.location)).replace(/[^a-z0-9]+/g, " ").trim()].join("|");
}

/** Groups postings into clone groups (same key and similar description), keeping the input order of each group's first member. */
export function groupClones<T extends CloneInput>(jobs: T[]): T[][] {
  const byKey = new Map<string, { words: Set<string>; members: T[] }[]>();
  const order: { words: Set<string>; members: T[] }[] = [];
  for (const j of jobs) {
    const k = cloneKey(j);
    const words = wordSet(j.description);
    const clusters = byKey.get(k) ?? [];
    const hit = clusters.find((c) => similarity(c.words, words) >= CLONE_SIMILARITY);
    if (hit) hit.members.push(j);
    else {
      const c = { words, members: [j] };
      clusters.push(c);
      order.push(c);
      byKey.set(k, clusters);
    }
  }
  return order.map((c) => c.members);
}

const placeLabel = (location: string) => {
  const s = location.replace(/^(fully\s+)?remote\s*[-–—,:/|(]*\s*/i, "").replace(/\)$/, "").replace(/\s*[-–—,/|]\s*remote$/i, "").trim();
  return s || location.trim() || "Remote";
};

/**
 * The single role for a group: the member already stored (so its page and URL stay) or else the smallest id, the union of the
 * countries, a location line naming the places, the newest posting date and, for 2+ members, the per-location postings.
 */
/** The place a copy stands for: its location line, or the place in its title when the location only says "Remote". */
function placeOf(j: CloneInput): { label: string; countries: string[] | "worldwide" } {
  const fromLocation = placeLabel(j.location);
  const suffix = j.title.slice(baseTitle(j.title, j.location).length).replace(/^[\s\-–—|·,:/([]+|[)\]\s]+$/g, "").trim();
  const generic = /^(remote|global|anywhere|worldwide)?$/i.test(fromLocation);
  const label = generic && suffix ? suffix : fromLocation;
  const named = Array.isArray(j.countries) && j.countries.length === 0 && suffix ? countriesFromLocation(suffix) : j.countries;
  return { label, countries: named };
}

export function mergeGroup<T extends CloneInput>(group: T[], storedIds: ReadonlySet<string> = new Set()) {
  const sorted = [...group].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const primary = sorted.find((j) => storedIds.has(j.id)) ?? sorted[0];
  if (group.length === 1) return { primary, title: primary.title, countries: primary.countries, location: primary.location, postedAt: primary.postedAt ?? null, variants: null as Variant[] | null, absorbed: [] as string[] };
  const placed = group.map((j) => ({ j, ...placeOf(j) })).sort((a, b) => a.label.localeCompare(b.label));
  // Copies name their own place; one generic "Remote" copy next to them must not turn the role worldwide or blank.
  const countries = mergeCountries(placed.map((p) => p.countries));
  const places = [...new Set(placed.map((p) => p.label).filter((l) => l && !/^remote$/i.test(l)))];
  const location = places.length === 0 ? "Remote" : places.length <= 3 ? `Remote · ${places.join(", ")}` : `Remote · ${places.slice(0, 3).join(", ")} +${places.length - 3}`;
  const variants: Variant[] = placed.map((p) => ({ location: p.label || "Remote", countries: p.countries === "worldwide" ? ["worldwide"] : p.countries, url: p.j.url, applyUrl: p.j.applyUrl ?? null }));
  const postedAt = group.map((j) => j.postedAt).filter((d): d is string => !!d).sort().at(-1) ?? null;
  return { primary, title: baseTitle(primary.title, primary.location), countries, location: location.slice(0, 300), postedAt, variants, absorbed: group.filter((j) => j.id !== primary.id).map((j) => j.id) };
}

/** Variants as stored (Json column), tolerant of anything malformed. */
export function variantList(raw: unknown): Variant[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((v): Variant[] => {
    if (!v || typeof v !== "object") return [];
    const o = v as Record<string, unknown>;
    if (typeof o.url !== "string" || !/^https:\/\//.test(o.url)) return [];
    return [{ location: typeof o.location === "string" ? o.location : "", countries: Array.isArray(o.countries) ? o.countries.filter((c): c is string => typeof c === "string") : [], url: o.url, applyUrl: typeof o.applyUrl === "string" && /^https:\/\//.test(o.applyUrl) ? o.applyUrl : null }];
  });
}
