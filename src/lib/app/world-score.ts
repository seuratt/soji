import { ROLE_CATEGORIES } from "@/lib/cv/match";

type RoleType = keyof typeof ROLE_CATEGORIES;
import { conceptKeywords, conceptsOf, conceptTitleScore, fold, type WeightedLabel } from "./area-concepts";
import { asAreas, type AreaLevel } from "./profile-profession";
import { asTitles } from "./profile-wizard";

/**
 * V9 QA I1 · Scoring of Worldwide (hybrid / on-site) roles for a person.
 *
 * The shared match engine (src/lib/cv/match.ts) is built for remote roles: it rejects every role with `remote: false`,
 * so no Worldwide role was ever a fit and the list fell back to "newest". Worldwide roles carry only a title, a company,
 * a 220-character summary and the categories of `classifyTitle`, so they are scored here from the title, by what the
 * person told us, in this order of weight:
 *
 *   profession (40) > job titles they look for (30) > secondary areas by level (adv 25 · mid 18 · basic 10)
 *   > explicitly chosen role types (category of the title, 10) > skills found in the title or summary (4 each, max 15)
 *
 * plus the leadership modifier of `conceptTitleScore` (lead / manager titles within the person's own functions only).
 * A role is a fit from WORLD_FIT_MIN points; the shown score is 50 + 0.6 × points (max 97), the same 0–100 scale as
 * the other sources. Pure (tested in world-score.test.ts).
 */
export const WORLD_FIT_MIN = 18;
const AREA_WEIGHT: Record<AreaLevel, number> = { adv: 25, mid: 18, basic: 10 };
const SKILL_POINTS = 4;
const SKILL_MAX = 15;

export type WorldTerms = {
  labels: WeightedLabel[];
  /** Folded phrases matched literally in the title (profession, titles), when no concept recognises them. */
  phrases: { text: string; weight: number }[];
  /** Folded profession and sought titles: written in a job title, they add an exact-title bonus. */
  exact: string[];
  skills: string[];
  categories: Set<string>;
  /** Words for the database pre-filter (title LIKE), most important first. */
  keywords: string[];
  /** Skill words for the database pre-filter (title or summary LIKE). */
  skillKeywords: string[];
};

type ProfileLike = { profession?: string | null; secondaryAreas?: unknown; targetTitles?: unknown; targetRoles?: unknown };

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "em", "the", "and", "of", "for", "y", "del", "la", "el", "senior", "junior", "pleno", "jr", "sr"]);
const words = (s: string) => fold(s).split(/[^a-z0-9+#.]+/).filter((w) => w.length >= 3 && !STOP.has(w));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text: string, w: string) => new RegExp(`(^|[^a-z0-9])${escape(w)}($|[^a-z0-9])`).test(text);

export function worldTerms(p: ProfileLike | null | undefined, skillNames: string[]): WorldTerms {
  const profession = (p?.profession ?? "").trim();
  const areas = asAreas(p?.secondaryAreas);
  const titles = asTitles(p?.targetTitles);
  const labels: WeightedLabel[] = [];
  const phrases: { text: string; weight: number }[] = [];
  if (profession) labels.push({ label: profession, weight: 40 });
  for (const t of titles) labels.push({ label: t, weight: 30 });
  for (const a of areas) {
    labels.push({ label: a.label, weight: AREA_WEIGHT[a.level] ?? 10 });
    if (a.en) labels.push({ label: a.en, weight: AREA_WEIGHT[a.level] ?? 10 });
  }
  // A profession or title no concept knows ("Enfermeira", "Chef de cozinha") is matched by its own words.
  for (const [text, weight] of [[profession, 40], ...titles.map((t) => [t, 30] as const)] as const)
    if (text && !conceptsOf(text).some((c) => c !== "leadership")) phrases.push({ text: fold(text), weight });
  const roles = Array.isArray(p?.targetRoles) ? (p!.targetRoles as unknown[]).filter((r): r is RoleType => typeof r === "string" && r in ROLE_CATEGORIES) : [];
  const categories = new Set(roles.filter((r) => r !== "domain_expert").flatMap((r) => ROLE_CATEGORIES[r]));
  const skills = [...new Set(skillNames.map((s) => fold(s.trim())).filter((s) => s.length >= 2 && s.length <= 40))].slice(0, 50);
  const kw = conceptKeywords([profession, ...titles, ...areas.flatMap((a) => [a.label, a.en ?? null])], 24);
  for (const ph of phrases) for (const w of [ph.text, ...words(ph.text)]) if (w.length >= 3 && !kw.includes(w)) kw.push(w);
  const exact = [profession, ...titles].map((x) => fold(x).trim()).filter((x) => x.length >= 4);
  return { labels, phrases, exact, skills, categories, keywords: kw.slice(0, 24), skillKeywords: skills.filter((s) => s.length >= 3).slice(0, 8) };
}

/** Does the person give us anything to score Worldwide roles by? */
export const hasWorldTerms = (t: WorldTerms) => t.labels.length > 0 || t.phrases.length > 0 || t.categories.size > 0;

/** Points of one role (0 = unrelated). */
export function worldPoints(row: { title: string; categories?: string[]; translation?: { description?: string | null } | null }, t: WorldTerms): number {
  const title = fold(row.title);
  let pts = conceptTitleScore(row.title, t.labels);
  // The profession or a sought title written in the job title ("Senior Product Designer" for a Product Designer) ranks
  // above a neighbouring role the concepts also reach ("UI Engineer").
  for (const ex of t.exact) if (title.includes(ex)) {
    pts += 25;
    break;
  }
  for (const ph of t.phrases) {
    if (title.includes(ph.text)) pts += ph.weight;
    else {
      const ws = words(ph.text);
      const hit = ws.filter((w) => hasWord(title, w)).length;
      if (ws.length && hit) pts += Math.round((ph.weight * hit) / ws.length / 2);
    }
  }
  if (t.categories.size && (row.categories ?? []).some((c) => t.categories.has(c))) pts += 10;
  if (pts > 0 && t.skills.length) {
    const text = `${title} ${fold(row.translation?.description ?? "")}`;
    let s = 0;
    for (const k of t.skills) if (hasWord(text, k)) s += SKILL_POINTS;
    pts += Math.min(SKILL_MAX, s);
  }
  return pts;
}

/** The shown score (0–100 scale) or null when the role is not a fit. */
export function scoreWorldRow(row: Parameters<typeof worldPoints>[0], t: WorldTerms): number | null {
  const pts = worldPoints(row, t);
  if (pts < WORLD_FIT_MIN) return null;
  return Math.min(97, Math.round(50 + pts * 0.6));
}

/** The same role posted for several offices or boards (same company and title) is listed once: the newest copy wins. */
export const worldKey = (w: { company: string; title: string }) => fold(`${w.company}|${w.title}`).replace(/\s+/g, " ").trim();
export function dedupeWorld<T extends { w: { company: string; title: string } }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = worldKey(r.w);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
