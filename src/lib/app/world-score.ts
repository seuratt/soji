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
/** QA I8, R2-I1: a chosen role type without proof in the title (category only) shows at most 69 (medium band). */
const TYPE_UNPROVEN_MAX = 69;

export type WorldTerms = {
  labels: WeightedLabel[];
  /** Folded free phrases (a profession, title or part of one no concept knows) and their distinctive words. */
  phrases: { text: string; words: string[]; core: string[]; weight: number; from: "profession" | "title" | "area"; shown: string; level?: AreaLevel }[];
  /** Folded profession and sought titles: written in a job title, they add an exact-title bonus. */
  exact: string[];
  skills: { key: string; name: string }[];
  /** Categories of the role types the person chose (role → its categories). */
  roles: { role: RoleType; cats: Set<string> }[];
  /** Words for the database pre-filter (title LIKE), most important first: the profession and titles. */
  keywords: string[];
  /** APP-551: the secondary areas' words, read in a separate pool so they never crowd the profession out. */
  areaKeywords: string[];
  /** 02/12 · Words of the chosen kinds of work (role types: AI training, translation, QA…) for the database pre-filter, so
   *  a profile with only role types gets Worldwide candidates (the wizard count and the list read the same pool). */
  roleKeywords: string[];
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
/**
 * QA I4 · The head of an occupation label: the words before its qualifiers ("nurse responsible for general care" → nurse,
 * "chef de cozinha" → chef, "enfermeira obstetra" → enfermeira, obstetra). Written in a job title, they are enough for
 * most of the weight ("Registered Nurse", "Head Chef").
 */
const QUALIFIER = /\b(responsible|for|of|in|with|specialis\w*|specializ\w*|de|da|do|das|dos|em|para|na|no|en|con|del|y|e|and)\b/;
export function coreWords(label: string, english = false): string[] {
  const f = fold(label);
  const m = f.match(QUALIFIER);
  const head = m && m.index ? f.slice(0, m.index) : f;
  const core = distinctive(head);
  // An English compound ends with its noun ("veterinary nurse" → nurse); a generic noun ("mechanical engineer") keeps the
  // field word instead.
  const last = words(head).at(-1);
  if (english && last && !GENERIC_WORDS.has(last)) return [last];
  return core.length ? core : distinctive(f);
}
const SOFTWARE_SUBJECT = /\b(software|developer|app|apps|platform|infrastructure|saas|phd|large model|model evaluation|product (designer|manager)|ux|ui|frontend|front[- ]end|backend|back[- ]end|full[- ]?stack|scheduling|data scientist)\b/;
/** A word or its plural / "-ing" form ("nurse" → nurses, nursing). */
const hasStem = (text: string, w: string) => hasWord(text, w) || hasWord(text, `${w}s`) || (w.endsWith("e") && hasWord(text, `${w.slice(0, -1)}ing`));

/**
 * QA I6 · Words that name the clients' sector, not the job ("Partnership Manager - Accountant Sector", "BDR (Accountant
 * partnerships)", "Software Engineer, Public Sector") are left out of the title before scoring.
 */
export const stripSector = (title: string) =>
  title
    // QA R2-I3: only a suffix after a separator or in brackets ("… - Accountant Sector", "(Accountant partnerships)"),
    // never the function before it ("Senior Accountant - Partnerships" keeps "Senior Accountant").
    .replace(/(\s*[,|:]\s*|\s[-–—]\s*|\s*\()([\w&'-]+\s+){0,2}(sector|partnerships?|industry|industries|vertical|segment)\b\)?/gi, " ")
    // French "chef d'équipe / de projet" is a lead, not a cook.
    .replace(/\bchef(\(fe\))?\s+(d['’]\s*[ée]quipe|de (projet|produit|service|mission))/gi, " ");

/** "Founder & Design Engineer" → ["Founder", "Design Engineer"]. */
export const titleParts = (s: string) => s.split(/\s*(?:&|\/|,|\+|\||;|\s-\s|\s–\s|\band\b|\be\b|\by\b)\s*/i).map((x) => x.trim()).filter(Boolean);

const hasConcept = (s: string) => conceptsOf(s).some((c) => c !== "leadership");

export function worldTerms(p: (ProfileLike & { professionEn?: string | null; professionEnLookedUp?: boolean }) | null | undefined, skillNames: string[]): WorldTerms {
  const profession = (p?.profession ?? "").trim();
  const professionEn = (p?.professionEn ?? "").trim();
  // QA R2-B1: an English label looked up for typed text is matched as words only, never as concepts.
  const profEnLookedUp = !!p?.professionEnLookedUp;
  // English labels resolved on the server for free areas (scoringProfile) are kept; asAreas keeps them only for ESCO picks.
  const rawAreas = Array.isArray(p?.secondaryAreas) ? (p!.secondaryAreas as { label?: unknown; en?: unknown; enLookedUp?: unknown }[]) : [];
  const areas: (ReturnType<typeof asAreas>[number] & { enLookedUp?: boolean })[] = asAreas(p?.secondaryAreas).map((a) => {
    if (a.en) return a;
    const raw = rawAreas.find((r) => typeof r?.label === "string" && fold(r.label).trim() === fold(a.label));
    const en = raw?.en;
    return typeof en === "string" && en.trim() ? { ...a, en: en.trim().slice(0, 120), enLookedUp: raw?.enLookedUp === true } : a;
  });
  const titles = asTitles(p?.targetTitles);
  const labels: WeightedLabel[] = [];
  if (profession) labels.push({ label: profession, weight: PROFESSION_WEIGHT, from: "profession", shown: profession });
  if (professionEn && !profEnLookedUp && fold(professionEn) !== fold(profession)) labels.push({ label: professionEn, weight: PROFESSION_WEIGHT, from: "profession", shown: profession || professionEn });
  for (const t of titles) for (const part of [t, ...titleParts(t)]) labels.push({ label: part, weight: TITLE_WEIGHT, from: "title", shown: t });
  for (const a of areas) {
    const weight = AREA_WEIGHT[a.level] ?? AREA_WEIGHT.basic;
    labels.push({ label: a.label, weight, from: "area", shown: a.label, level: a.level });
    if (a.en && !a.enLookedUp) labels.push({ label: a.en, weight, from: "area", shown: a.label, level: a.level });
  }
  // A profession or title (or a part of one) no concept knows ("Enfermeira", "Mechanical Engineer") is matched by its
  // own distinctive words; generic words ("Founder", "Engineer") alone never count.
  const phrases: WorldTerms["phrases"] = [];
  // QA I4: areas no concept knows ("Enfermagem", "Cozinha") count by their words too, with the area's weight.
  // The last flag: a looked-up label (R2-B1) is always a phrase, whatever concepts its words would name.
  const free: [string, number, "profession" | "title" | "area", string, AreaLevel | undefined, boolean, boolean][] = [
    [profession, PROFESSION_WEIGHT, "profession", profession, undefined, false, false],
    [professionEn, PROFESSION_WEIGHT, "profession", profession || professionEn, undefined, true, profEnLookedUp],
    ...titles.flatMap((t) => titleParts(t).map((part) => [part, TITLE_WEIGHT, "title", t, undefined, false, false] as [string, number, "title", string, undefined, boolean, boolean])),
    ...areas.flatMap((a) => ([[a.label, false, false], [a.en ?? "", true, !!a.enLookedUp]] as const).map(([x, en, lu]) => [x, AREA_WEIGHT[a.level] ?? AREA_WEIGHT.basic, "area", a.label, a.level, en, lu] as [string, number, "area", string, AreaLevel, boolean, boolean])),
  ];
  for (const [text, weight, from, shown, level, english, lookedUp] of free) {
    // A label with any concept (leadership included) is scored by the concepts, not by its words.
    if (!text || (!lookedUp && conceptsOf(text).length)) continue;
    const ws = distinctive(text);
    if (!ws.length || phrases.some((x) => x.text === fold(text))) continue;
    phrases.push({ text: fold(text), words: ws, core: coreWords(text, english), weight, from, shown, ...(level ? { level } : {}) });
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
  const kw = conceptKeywords([profession, profEnLookedUp ? null : professionEn, ...titles.flatMap((t) => [t, ...titleParts(t)])], 24);
  for (const ph of phrases) for (const w of [ph.text, ...ph.words]) if (w.length >= 3 && !kw.includes(w)) kw.push(w);
  const areaKw = conceptKeywords(areas.flatMap((a) => [a.label, a.enLookedUp ? null : (a.en ?? null)]), 24).filter((k) => !kw.includes(k));
  const exact = [profession, professionEn, ...titles].map((x) => fold(x).trim()).filter((x) => x.length >= 4 && (hasConcept(x) || distinctive(x).length > 0));
  return {
    labels,
    phrases,
    exact: [...new Set(exact)],
    skills,
    roles,
    keywords: kw.slice(0, 24),
    areaKeywords: areaKw.slice(0, 16),
    roleKeywords: roleKeywordsFor(roles.map((r) => r.role)).filter((k) => !kw.includes(k) && !areaKw.includes(k)).slice(0, 16),
    // QA M8: plain skill names only ("figma", "react"), never "ai & emerging tools: figma ai" (useless as a LIKE).
    skillKeywords: skills.map((s) => s.key).filter((s) => /^[a-z0-9+#.]+( [a-z0-9+#.]+)?$/.test(s) && s.length >= 3 && s.length <= 24).slice(0, 8),
  };
}

/**
 * Pre-filter words of the chosen kinds of work (02/12, FWC-M2): phrases only, never bare "data", "test", "analyst" or
 * "quality", which filled the candidate pool with any data or test role (and tripled the read time).
 */
const ROLE_PHRASES: Partial<Record<RoleType, string[]>> = {
  rlhf: ["ai trainer", "ai tutor", "rlhf", "ai rater", "ai evaluator", "linguistic evaluator", "search quality", "ai training"],
  annotation: ["annotation", "annotator", "labeling", "labelling", "data annotation"],
  data_qa: ["data quality", "qa tester", "quality assurance", "data annotation", "qa analyst", "ai quality"],
  language: ["translator", "localization", "localisation", "linguist", "interpreter", "tradutor", "transcri"],
  writing_review: ["writer", "copywriter", "editor", "proofread"],
  writing: ["writer", "copywriter", "editor", "content writer"],
};
export function roleKeywordsFor(roles: string[]): string[] {
  const out: string[] = [];
  for (const r of roles) for (const k of ROLE_PHRASES[r as RoleType] ?? []) if (!out.includes(k)) out.push(k);
  return out;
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
  const own = stripSector(row.title);
  const title = fold(own);
  const hit = conceptTitleHit(own, t.labels);
  let pts = hit.score;
  let label: FitParts["label"] = hit.best?.from ? { from: hit.best.from, text: hit.best.shown ?? hit.best.label, ...(hit.best.from === "area" && hit.best.level ? { level: hit.best.level } : {}) } : undefined;
  let best = hit.best?.weight ?? 0;
  // The best free phrase counts (the pt and en labels of one profession are one profession, never twice).
  let phrasePts = 0;
  // QA R2-M3: in a software / product title a profession word is the product's subject ("Software Engineer, Chef
  // Infrastructure", "Product Designer, Nursing App"), unless the person's own words are software words.
  const software = SOFTWARE_SUBJECT.test(title);
  for (const ph of t.phrases) {
    if (software && !ph.words.some((w) => SOFTWARE_SUBJECT.test(w))) continue;
    const all = ph.words.every((w) => hasStem(title, w));
    const core = ph.core.length > 0 && ph.core.every((w) => hasStem(title, w));
    const n = ph.words.filter((w) => hasStem(title, w)).length;
    // The head noun of the label in the title is the profession itself ("Registered Nurse" for "nurse responsible for
    // general care"): full weight; every distinctive word without the head, three quarters.
    const p = title.includes(ph.text) || core ? ph.weight : all ? Math.round(ph.weight * 0.75) : n ? Math.round((ph.weight * n) / ph.words.length / 2) : 0;
    if (p > phrasePts) {
      phrasePts = p;
      if (p > best) {
        best = p;
        label = { from: ph.from, text: ph.shown, ...(ph.from === "area" && ph.level ? { level: ph.level } : {}) };
      }
    }
  }
  pts += phrasePts;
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
): { score: number | null; parts: FitParts; cap?: number } {
  const engine = Math.max(0, Math.min(100, Math.round(engineScore)));
  if (!t || !hasWorldTerms(t)) return { score: engine, parts: { skills: [] } };
  const { pts, parts } = worldExplain({ title: job.title, company: job.company, translation: { description: job.body ?? "" } }, t, { types: false });
  const byTitle = pts > 0 ? Math.min(SHOWN_MAX, Math.round(50 + Math.max(pts, WORLD_FIT_MIN) * 0.6)) : 0;
  const explicit = !!role && chosenRoles.has(role);
  // Capped below the very-high band: a kind of work never sits with the person's own profession at the top. The engine
  // already required proof in the title (or an AI-training platform) for the kinds that need it; any other chosen role
  // type reached only by board categories ("design" → "Creative Producer") stays in the medium band (69, R2-I1).
  const proven = !!ROLE_TITLE_PROOF[role as RoleType];
  const byType = explicit ? Math.min(proven ? TYPE_MAX : TYPE_UNPROVEN_MAX, Math.round(55 + engine * 0.3)) : 0;
  const score = Math.max(byTitle, byType);
  if (!score) return { score: null, parts };
  if (byType > byTitle) return proven ? { score, parts: { ...parts, type: role as RoleType } } : { score, parts, cap: TYPE_UNPROVEN_MAX };
  return { score, parts };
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
