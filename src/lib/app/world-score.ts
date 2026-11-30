import { ROLE_CATEGORIES, roleProof, ROLE_TITLE_PROOF } from "@/lib/cv/match";

type RoleType = keyof typeof ROLE_CATEGORIES;
import { conceptKeywords, conceptsOf, conceptTitleHit, fold, type WeightedLabel } from "./area-concepts";
import { asAreas, type AreaLevel } from "./profile-profession";
import { asTitles } from "./profile-wizard";

/**
 * V9 QA I1, retuned in APP-551 · Scoring of roles by what the person told us (Worldwide roles, and the compatibility %
 * of every source).
 *
 * The shared match engine (src/lib/cv/match.ts) is built for remote roles: it rejects every role with `remote: false`,
 * so Worldwide roles are scored here from the title (and the 220-character summary for skills):
 *
 *   profession (40) ≈ advanced area (35) > sought titles (30) > intermediate area (22) > basic area (12)
 *   (the best of the person's concepts the title belongs to, + 5 per further one, max +10; `conceptTitleHit`)
 *   + the profession or a sought title written in the job title (25)
 *   + a kind of work the person chose, with proof in the title (35; "Red Team Lead" is not AI training)
 *   + skills found in the title or summary (4 each, max 15)
 *   + the leadership modifier (lead / manager titles within the person's own functions only).
 *
 * A role is a fit from WORLD_FIT_MIN points; the shown score is 50 + 0.6 × points (max 97), the same 0–100 scale as
 * the other sources (`engineCompat`). Pure (tested in world-score.test.ts and match-golden.test.ts).
 */
export const WORLD_FIT_MIN = 18;
export const AREA_WEIGHT: Record<AreaLevel, number> = { adv: 35, mid: 22, basic: 12 };
export const PROFESSION_WEIGHT = 40;
export const TITLE_WEIGHT = 30;
const EXACT_POINTS = 25;
const TYPE_POINTS = 35;
const CATEGORY_POINTS = 10;
const SKILL_POINTS = 4;
const SKILL_MAX = 15;
const SHOWN_MAX = 97;
/** A role reached only by a chosen kind of work (AI training, writing review) shows at most 84 (high band). */
const TYPE_MAX = 84;

export type WorldTerms = {
  labels: WeightedLabel[];
  /** Folded free phrases (a profession, title or part of one no concept knows) and their distinctive words. */
  phrases: { text: string; words: string[]; weight: number; from: "profession" | "title"; shown: string }[];
  /** Folded profession and sought titles: written in a job title, they add an exact-title bonus. */
  exact: string[];
  skills: { key: string; name: string }[];
  /** Categories of the role types the person chose (role → its categories). */
  roles: { role: RoleType; cats: Set<string> }[];
  /** Words for the database pre-filter (title LIKE), most important first: the profession and titles. */
  keywords: string[];
  /** APP-551: the secondary areas' words, read in a separate pool so they never crowd the profession out. */
  areaKeywords: string[];
  /** Skill words for the database pre-filter (title or summary LIKE). */
  skillKeywords: string[];
};

type ProfileLike = { profession?: string | null; secondaryAreas?: unknown; targetTitles?: unknown; targetRoles?: unknown };

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "em", "the", "and", "of", "for", "y", "del", "la", "el", "en", "a", "o", "at", "in"]);
/**
 * APP-551 · Words that name a level or a family of work but not the work itself: alone they never make a title relevant
 * ("Founder & Design Engineer" must not reach every "engineer").
 */
export const GENERIC_WORDS = new Set([
  "engineer", "engineers", "engineering", "engenheiro", "engenheira", "engenharia", "ingeniero", "ingeniera", "ingenieria",
  "design", "designer", "designers", "manager", "management", "gestor", "gestora", "lead", "leader", "lider", "senior", "junior",
  "pleno", "jr", "sr", "staff", "principal", "founder", "cofounder", "co-founder", "fundador", "fundadora", "specialist",
  "especialista", "consultant", "consultor", "consultora", "associate", "director", "diretor", "diretora", "directora", "head",
  "chief", "officer", "member", "technical", "tecnico", "tecnica", "expert", "analyst", "analista", "professional",
  "profissional", "team", "global", "remote", "worker", "intern", "trainee", "assistant", "coordinator", "coordenador",
  "coordenadora", "executive", "executivo", "executiva", "owner", "partner", "advisor", "freelance", "freelancer", "contractor",
]);
const words = (s: string) => fold(s).split(/[^a-z0-9+#]+/).filter((w) => w.length >= 3 && !STOP.has(w));
const distinctive = (s: string) => words(s).filter((w) => !GENERIC_WORDS.has(w));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text: string, w: string) => new RegExp(`(^|[^a-z0-9])${escape(w)}($|[^a-z0-9])`).test(text);
/** "Founder & Design Engineer" → ["Founder", "Design Engineer"]. */
export const titleParts = (s: string) => s.split(/\s*(?:&|\/|,|\+|\||;|\s-\s|\s–\s|\band\b|\be\b|\by\b)\s*/i).map((x) => x.trim()).filter(Boolean);

const hasConcept = (s: string) => conceptsOf(s).some((c) => c !== "leadership");

export function worldTerms(p: (ProfileLike & { professionEn?: string | null }) | null | undefined, skillNames: string[]): WorldTerms {
  const profession = (p?.profession ?? "").trim();
  const professionEn = (p?.professionEn ?? "").trim();
  const areas = asAreas(p?.secondaryAreas);
  const titles = asTitles(p?.targetTitles);
  const labels: WeightedLabel[] = [];
  if (profession) labels.push({ label: profession, weight: PROFESSION_WEIGHT, from: "profession", shown: profession });
  if (professionEn && fold(professionEn) !== fold(profession)) labels.push({ label: professionEn, weight: PROFESSION_WEIGHT, from: "profession", shown: profession || professionEn });
  for (const t of titles) for (const part of [t, ...titleParts(t)]) labels.push({ label: part, weight: TITLE_WEIGHT, from: "title", shown: t });
  for (const a of areas) {
    const weight = AREA_WEIGHT[a.level] ?? AREA_WEIGHT.basic;
    labels.push({ label: a.label, weight, from: "area", shown: a.label, level: a.level });
    if (a.en) labels.push({ label: a.en, weight, from: "area", shown: a.label, level: a.level });
  }
  // A profession or title (or a part of one) no concept knows ("Enfermeira", "Mechanical Engineer") is matched by its
  // own distinctive words; generic words ("Founder", "Engineer") alone never count.
  const phrases: WorldTerms["phrases"] = [];
  const free: [string, number, "profession" | "title", string][] = [
    [profession, PROFESSION_WEIGHT, "profession", profession],
    [professionEn, PROFESSION_WEIGHT, "profession", profession || professionEn],
    ...titles.flatMap((t) => titleParts(t).map((part) => [part, TITLE_WEIGHT, "title", t] as [string, number, "title", string])),
  ];
  for (const [text, weight, from, shown] of free) {
    if (!text || hasConcept(text)) continue;
    const ws = distinctive(text);
    if (!ws.length || phrases.some((x) => x.text === fold(text))) continue;
    phrases.push({ text: fold(text), words: ws, weight, from, shown });
  }
  const chosen = Array.isArray(p?.targetRoles) ? (p!.targetRoles as unknown[]).filter((r): r is RoleType => typeof r === "string" && r in ROLE_CATEGORIES) : [];
  const roles = chosen.filter((r) => r !== "domain_expert").map((role) => ({ role, cats: new Set(ROLE_CATEGORIES[role]) }));
  const seenSkill = new Set<string>();
  const skills: WorldTerms["skills"] = [];
  for (const name of skillNames) {
    const key = fold(name.trim());
    if (key.length < 2 || key.length > 40 || seenSkill.has(key)) continue;
    seenSkill.add(key);
    skills.push({ key, name: name.trim() });
    if (skills.length >= 50) break;
  }
  const kw = conceptKeywords([profession, professionEn, ...titles.flatMap((t) => [t, ...titleParts(t)])], 24);
  for (const ph of phrases) for (const w of [ph.text, ...ph.words]) if (w.length >= 3 && !kw.includes(w)) kw.push(w);
  const areaKw = conceptKeywords(areas.flatMap((a) => [a.label, a.en ?? null]), 24).filter((k) => !kw.includes(k));
  const exact = [profession, professionEn, ...titles].map((x) => fold(x).trim()).filter((x) => x.length >= 4 && (hasConcept(x) || distinctive(x).length > 0));
  return {
    labels,
    phrases,
    exact: [...new Set(exact)],
    skills,
    roles,
    keywords: kw.slice(0, 24),
    areaKeywords: areaKw.slice(0, 16),
    skillKeywords: skills.map((s) => s.key).filter((s) => s.length >= 3).slice(0, 8),
  };
}

/** Does the person give us anything to score roles by? */
export const hasWorldTerms = (t: WorldTerms) => t.labels.length > 0 || t.phrases.length > 0 || t.roles.length > 0;

/** APP-551 · Why a role fits: the parts that counted, for "Porque te serve" (texts in page.tsx). */
export type FitParts = {
  /** The best of the person's labels the title belongs to (profession, a sought title or an area with its level). */
  label?: { from: "profession" | "title" | "area"; text: string; level?: AreaLevel };
  /** A chosen kind of work, proven by the title. */
  type?: RoleType;
  /** The person's skills found in the title or summary (as the person wrote them). */
  skills: string[];
  leadership?: boolean;
  /** The person's level, when the title's level is close to it (set by the feed, which knows the seniority). */
  level?: string;
};

type ScoreRow = { title: string; company?: string; categories?: string[]; translation?: { description?: string | null } | null };

/** Points of one role (0 = unrelated) and the parts that counted. `types: false` leaves the kinds of work out (engine rows). */
export function worldExplain(row: ScoreRow, t: WorldTerms, opts: { types?: boolean } = {}): { pts: number; parts: FitParts } {
  const title = fold(row.title);
  const hit = conceptTitleHit(row.title, t.labels);
  let pts = hit.score;
  let label: FitParts["label"] = hit.best?.from ? { from: hit.best.from, text: hit.best.shown ?? hit.best.label, ...(hit.best.from === "area" && hit.best.level ? { level: hit.best.level } : {}) } : undefined;
  let best = hit.best?.weight ?? 0;
  for (const ph of t.phrases) {
    const all = ph.words.every((w) => hasWord(title, w));
    const n = ph.words.filter((w) => hasWord(title, w)).length;
    const p = title.includes(ph.text) ? ph.weight : all ? Math.round(ph.weight * 0.75) : n ? Math.round((ph.weight * n) / ph.words.length / 2) : 0;
    if (p > 0) {
      pts += p;
      if (p > best) {
        best = p;
        label = { from: ph.from, text: ph.shown };
      }
    }
  }
  // The profession or a sought title written in the job title ("Senior Product Designer" for a Product Designer) ranks
  // above a neighbouring role the concepts also reach ("UI Engineer").
  if (pts > 0)
    for (const ex of t.exact)
      if (title.includes(ex)) {
        pts += EXACT_POINTS;
        break;
      }
  let type: RoleType | undefined;
  if (opts.types !== false && t.roles.length) {
    const cats = row.categories ?? [];
    const r = t.roles.find((x) => cats.some((c) => x.cats.has(c)) && roleProof(x.role, row.title, row.company ?? ""));
    if (r) {
      // A kind of work that needs proof is worth an advanced area; the others (category only) a little.
      const p = ROLE_TITLE_PROOF[r.role] ? TYPE_POINTS : CATEGORY_POINTS;
      pts += p;
      if (ROLE_TITLE_PROOF[r.role]) type = r.role;
    }
  }
  const skills: string[] = [];
  if (pts > 0 && t.skills.length) {
    const text = `${title} ${fold(row.translation?.description ?? "")}`;
    for (const k of t.skills) if (hasWord(text, k.key)) skills.push(k.name);
    pts += Math.min(SKILL_MAX, skills.length * SKILL_POINTS);
  }
  return { pts, parts: { label, type, skills: skills.slice(0, 4), leadership: hit.leadership || undefined } };
}

export const worldPoints = (row: ScoreRow, t: WorldTerms) => worldExplain(row, t).pts;

/** Points → the shown 0–100 score (null below the fit threshold). */
export const pointsScore = (pts: number): number | null => (pts < WORLD_FIT_MIN ? null : Math.min(SHOWN_MAX, Math.round(50 + pts * 0.6)));

/** The shown score (0–100 scale) or null when the role is not a fit. */
export function scoreWorldRow(row: ScoreRow, t: WorldTerms): number | null {
  return pointsScore(worldPoints(row, t));
}

/**
 * APP-551 · The compatibility % of a role the shared engine matched (SOJI and Tech & Startups), on the Worldwide scale:
 * by its title (profession, titles, areas, skills) like a Worldwide role; a role reached only through a kind of work the
 * person chose (AI training, writing review, with proof in the title) is worth 70–85 by the engine's own factors (goal,
 * country, language). Without anything to score by (an old profile with only role types) the engine's score stays.
 * null = the title says nothing the person told us and no chosen kind of work reached it: not a fit.
 */
export function engineCompat(
  job: { title: string; company: string; body?: string | null },
  engineScore: number,
  role: string | undefined,
  t: WorldTerms | null,
  chosenRoles: Set<string>,
): { score: number | null; parts: FitParts } {
  const engine = Math.max(0, Math.min(100, Math.round(engineScore)));
  if (!t || !hasWorldTerms(t)) return { score: engine, parts: { skills: [] } };
  const { pts, parts } = worldExplain({ title: job.title, company: job.company, translation: { description: job.body ?? "" } }, t, { types: false });
  const byTitle = pts > 0 ? Math.min(SHOWN_MAX, Math.round(50 + Math.max(pts, WORLD_FIT_MIN) * 0.6)) : 0;
  const explicit = !!role && chosenRoles.has(role);
  // Capped below the very-high band: a kind of work never sits with the person's own profession at the top.
  const byType = explicit ? Math.min(TYPE_MAX, Math.round(55 + engine * 0.3)) : 0;
  const score = Math.max(byTitle, byType);
  if (!score) return { score: null, parts };
  return { score, parts: byType > byTitle && ROLE_TITLE_PROOF[role as RoleType] ? { ...parts, type: role as RoleType } : parts };
}

export { fitBand, type FitBand } from "./fit-band";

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
