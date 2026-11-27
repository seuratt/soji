/**
 * Profile wizard after sign-up (APP-544, made adaptive in APP-546). Pure answer rules shared by the screen, the server
 * actions and their tests. The step graph (sections, conditions, progress) lives in `wizard-graph.ts`.
 *
 * Every answer is used somewhere (GlobalWork's quiz asks 25 questions it never uses; we don't):
 * - goals + principal goal + start → Hoje status line and "candidata-te esta semana" task;
 * - work types + principal work type → Vagas › Para ti (only the kinds asked for, the principal first) and the result count;
 * - target titles (free text) + sectors to seek → the profile text that orders matches; sectors to avoid → those roles go last;
 * - experience + equipment → job panel hints; all of them shown in Perfil › O que procuras.
 */
/** APP-546 B: every kind of job seeker, not only extra income (Pedro, 28/11). "fulltime" (APP-544) reads as "stable". */
export const GOALS = ["extra", "stable", "first", "grow", "switch", "return", "abroad", "explore"] as const;
/** Values saved before APP-546 B, mapped on read (no data migration needed). */
const LEGACY_GOALS: Record<string, string> = { fulltime: "stable" };
export const START_WHEN = ["now", "month", "later"] as const;
export const EXPERIENCE = ["lt1", "y1_3", "y3_5", "y5p"] as const;
export const EQUIPMENT = ["laptop", "internet", "headset", "webcam"] as const;
/** APP-546: kinds of work (several). "hourly" = hourly projects / AI training (what SOJI lists today). */
export const WORK_TYPES = ["fulltime", "parttime", "contract", "hourly"] as const;
/** APP-546: sectors to look for or avoid (ordering only; nothing is hidden). */
export const SECTORS = ["ai", "tech", "fintech", "health", "education", "ecommerce", "media", "gaming", "travel", "public", "nonprofit", "crypto", "gambling"] as const;
export const MAX_TITLES = 5;
export const TITLE_MAX_LEN = 60;
export type Goal = (typeof GOALS)[number];
export type StartWhen = (typeof START_WHEN)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type WorkType = (typeof WORK_TYPES)[number];
export type Sector = (typeof SECTORS)[number];

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
const listOf = <T extends string>(list: readonly T[], v: unknown): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => isIn(list, x)))] : []);
export const asGoal = (v: unknown): Goal | null => {
  const x = typeof v === "string" ? (LEGACY_GOALS[v] ?? v) : v;
  return isIn(GOALS, x) ? x : null;
};
export const asStart = (v: unknown): StartWhen | null => (isIn(START_WHEN, v) ? v : null);
export const asExperience = (v: unknown): Experience | null => (isIn(EXPERIENCE, v) ? v : null);
export const asEquipment = (v: unknown): Equipment[] => listOf(EQUIPMENT, v);
export const asWorkType = (v: unknown): WorkType | null => (isIn(WORK_TYPES, v) ? v : null);
export const asWorkTypes = (v: unknown): WorkType[] => listOf(WORK_TYPES, v);
export const asSectors = (v: unknown): Sector[] => listOf(SECTORS, v);
export const asTitles = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, TITLE_MAX_LEN)).filter(Boolean))].slice(0, MAX_TITLES) : [];

/** Goals of a profile: the APP-546 list, else the APP-544 single goal (accounts that answered before). */
export const goalsOf = (p: { goals?: unknown; goal?: unknown } | null | undefined): Goal[] => {
  const many = Array.isArray(p?.goals) ? [...new Set(p!.goals.map(asGoal).filter((g): g is Goal => !!g))] : [];
  if (many.length) return many;
  const one = asGoal(p?.goal);
  return one ? [one] : [];
};
/** The principal goal: the one chosen as principal, else the only/first one. */
export const mainGoal = (p: { goals?: unknown; goal?: unknown; goalMain?: unknown } | null | undefined): Goal | null => {
  const gs = goalsOf(p);
  const m = asGoal(p?.goalMain);
  return m && gs.includes(m) ? m : (gs[0] ?? null);
};
/** The principal kind of work: the one chosen as principal, else the only one (null with none or several unranked). */
export const mainWorkType = (p: { workTypes?: unknown; workTypeMain?: unknown } | null | undefined): WorkType | null => {
  const ws = asWorkTypes(p?.workTypes);
  const m = asWorkType(p?.workTypeMain);
  return m && ws.includes(m) ? m : ws.length === 1 ? ws[0] : null;
};

/**
 * "Finished" for Hoje and the shell: the adaptive wizard ("done"), else the APP-544 counter (10) or the older five-step
 * onboarding (5). Once `wizardAt` is set, only "done" counts for the wizard.
 */
export const setupDone = (a: { wizardAt?: string | null; wizardStep?: number | null; onboardingStep: number }) =>
  a.onboardingStep >= 5 || (a.wizardAt ? a.wizardAt === "done" : (a.wizardStep ?? 0) >= 10);

export type ProfileHint = { kind: Equipment } | { kind: "years"; asks: number; have: Experience };

/** The items, with word boundaries ("Câmara Municipal" is not a webcam; "conhecimentos de computador" is not "own computer"). */
const EQUIP_PATTERNS: Record<Equipment, RegExp> = {
  headset: /\b(?:head ?sets?|headphones|microphones?|auscultadores|microfones?|auriculares|micr[oó]fonos?)\b/gi,
  webcam: /\b(?:web ?cams?|c[aâá]mara (?:web|ligada|encendida)|camera on|video camera)\b/gi,
  laptop: /\b(?:laptops?|own (?:computer|pc|device)|personal (?:computer|laptop)|computador (?:pr[oó]prio|port[aá]til)|port[aá]til pr[oó]prio|ordenador (?:propio|port[aá]til))\b/gi,
  internet: /\b(?:(?:stable|reliable|high[- ]speed) internet|internet (?:est[aá]vel|estable|fi[aá]vel)|conex[aã]o (?:est[aá]vel|fi[aá]vel)|conexi[oó]n (?:estable|fiable))\b/gi,
};
/** The posting must say the candidate needs it, close to the item (± 80 characters). */
const NEEDED = /\b(?:required|requirement|must(?: have)?|need(?:ed|s)?|necessary|mandatory|essential|you(?:'ll| will) need|obrigat[oó]ri[oa]s?|necess[aá]ri[oa]s?|precisas? de|[eé] preciso|requer(?:-se)?|requisitos?|imprescind[ií]vel|necesari[oa]s?|obligatori[oa]s?|necesitas|se requiere|requiere)\b/i;
const NEGATED = /\b(?:no|not|without|sem|n[aã]o|sin|ning[uú]n)\b[^.;]*$/i;
/** "N years of experience" / "N anos de experiência" / "N años de experiencia" (and "experience: N years"); not "contrato de 2 anos". */
const YEARS = [
  /\b(\d{1,2})\s*\+?\s*(?:years?|yrs)\s+(?:of\s+)?(?:[a-z-]+\s+){0,2}experience\b/i,
  /\b(\d{1,2})\s*\+?\s*anos\s+de\s+experi[eê]ncia\b/i,
  /\b(\d{1,2})\s*\+?\s*a[nñ]os\s+de\s+experiencia\b/i,
  /\bexperi(?:ence|[eê]ncia|encia)\s*(?:of|de|:)?\s*(?:at least|minimum|m[ií]nim[oa] de|pelo menos|al menos)?\s*(\d{1,2})\s*\+?\s*(?:years?|anos|a[nñ]os)\b/i,
];
/** Top of each bucket: a posting asking for more than this is a real gap ("1 to 3 years" covers a "2+ years" ask). */
const MAX_YEARS: Record<Experience, number> = { lt1: 0, y1_3: 3, y3_5: 5, y5p: Infinity };

function needs(text: string, re: RegExp): boolean {
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const around = text.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80);
    const need = around.match(NEEDED);
    // "no equipment needed", "não é necessário", "sin … necesario": a negated need is not a need.
    if (need && !NEGATED.test(around.slice(Math.max(0, (need.index ?? 0) - 40), need.index ?? 0))) return true;
  }
  return false;
}

/**
 * Hints for the job panel (APP-544): what the posting says the candidate needs and the person said they don't have.
 * Only from the posting's own words, in context (an item close to "required / obrigatório / necesitas…"; years only in
 * "N years of experience" phrases); nothing when the person skipped the question (no answer = no claim).
 */
export function profileHints(text: string, p: { experience: Experience | null; equipment: Equipment[] | null }): ProfileHint[] {
  const out: ProfileHint[] = [];
  if (p.equipment) {
    for (const k of EQUIPMENT) if (!p.equipment.includes(k) && needs(text, EQUIP_PATTERNS[k])) out.push({ kind: k });
  }
  if (p.experience) {
    const m = YEARS.map((re) => text.match(re)).find(Boolean);
    const asks = m ? Number(m[1]) : 0;
    if (asks > 0 && asks <= 30 && asks > MAX_YEARS[p.experience]) out.push({ kind: "years", asks, have: p.experience });
  }
  return out;
}

/** Equipment the person said they have, when they answered (null = not answered: no hints). */
export const equipmentAnswer = (v: unknown): Equipment[] | null => (Array.isArray(v) ? asEquipment(v) : null);

/**
 * Hoje (APP-544): a line that follows the person's goal, and whether to suggest applying this week. `appliedThisWeek`
 * counts applications moved to Candidatada in the last 7 days; "now" asks for 3.
 */
export function todayNudge(goal: Goal | null, start: StartWhen | null, appliedThisWeek: number): { line: Goal | "now" | null; applyTask: boolean; target: number } {
  const target = 3;
  const applyTask = start === "now" && appliedThisWeek < target;
  return { line: start === "now" ? "now" : goal, applyTask, target };
}

/** Monday (YYYY-MM-DD) of the calendar week of `day` (YYYY-MM-DD, already in the account's time zone). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}
