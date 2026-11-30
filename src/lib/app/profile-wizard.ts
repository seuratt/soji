import { PROFILE_LIMITS } from "./profile-limits";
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
/** APP-546 C adds "weeks2" (in two weeks); older answers keep reading. */
export const START_WHEN = ["now", "weeks2", "month", "later"] as const;
export const EXPERIENCE = ["lt1", "y1_3", "y3_5", "y5p"] as const;
export const EQUIPMENT = ["laptop", "internet", "headset", "webcam"] as const;
/** APP-546: kinds of work (several). "hourly" = hourly projects / AI training (what SOJI lists today). */
export const WORK_TYPES = ["fulltime", "parttime", "contract", "hourly"] as const;
/** APP-546: sectors to look for or avoid (ordering only; nothing is hidden). */
export const SECTORS = ["ai", "tech", "fintech", "health", "education", "ecommerce", "media", "gaming", "travel", "public", "nonprofit", "crypto", "gambling"] as const;
/** APP-546 C · section 4 "Experiência" and 5 "Condições". */
export const SENIORITY = ["intern", "junior", "mid", "senior", "lead", "director"] as const;
export const EDUCATION = ["secondary", "vocational", "bachelor", "master", "phd"] as const;
export const SITUATIONS = ["employed", "unemployed", "student", "returning"] as const;
export const SEARCHING = ["new", "m1_3", "m3_6", "m6p"] as const;
export const NOTICE = ["none", "w2", "m1", "m2", "m3p"] as const;
export const SCHEDULES = ["weekends", "nights"] as const;
/** Company size: startups and scale-ups are the Tech & Startups boards; "established" are the large platforms SOJI lists. */
export const COMPANY_SIZES = ["startup", "scaleup", "established"] as const;
/** V9 QA M4: the same cap as the Perfil editor and the server (profile-limits.ts). */
export const MAX_WIZARD_SKILLS = PROFILE_LIMITS.skills;
export const SKILL_MAX_LEN = 60;
export const MAX_TITLES = 5;
export const TITLE_MAX_LEN = 60;
export type Goal = (typeof GOALS)[number];
export type StartWhen = (typeof START_WHEN)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type WorkType = (typeof WORK_TYPES)[number];
export type Sector = (typeof SECTORS)[number];
export type Seniority = (typeof SENIORITY)[number];
export type Education = (typeof EDUCATION)[number];
export type Situation = (typeof SITUATIONS)[number];
export type Searching = (typeof SEARCHING)[number];
export type Notice = (typeof NOTICE)[number];
export type Schedule = (typeof SCHEDULES)[number];
export type CompanySize = (typeof COMPANY_SIZES)[number];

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
export const asSeniority = (v: unknown): Seniority | null => (isIn(SENIORITY, v) ? v : null);
export const asEducation = (v: unknown): Education | null => (isIn(EDUCATION, v) ? v : null);
export const asSituation = (v: unknown): Situation | null => (isIn(SITUATIONS, v) ? v : null);
export const asSearching = (v: unknown): Searching | null => (isIn(SEARCHING, v) ? v : null);
export const asNotice = (v: unknown): Notice | null => (isIn(NOTICE, v) ? v : null);
export const asSchedules = (v: unknown): Schedule[] => listOf(SCHEDULES, v);
/** Schedules the person accepts, when they answered (null = not answered: no hints). */
export const schedulesAnswer = (v: unknown): Schedule[] | null => (Array.isArray(v) ? asSchedules(v) : null);
export const asCompanySizes = (v: unknown): CompanySize[] => listOf(COMPANY_SIZES, v);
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

export type ProfileHint =
  | { kind: Equipment }
  | { kind: "years"; asks: number; have: Experience }
  | { kind: "degree"; asks: Education; have: Education }
  | { kind: Schedule }
  | { kind: "startNow" }
  | { kind: "hours"; asks: number; have: number }
  | { kind: "level"; asks: "senior" | "junior"; have: Seniority }
  | { kind: "inclusive" };

/** What the person answered that the panel compares with the posting (absent = not answered = no claim). */
export type HintPrefs = {
  experience: Experience | null;
  equipment: Equipment[] | null;
  education?: Education | null;
  schedules?: Schedule[] | null;
  startWhen?: StartWhen | null;
  notice?: Notice | null;
  hoursPerWeek?: number | null;
  seniority?: Seniority | null;
  inclusive?: boolean | null;
};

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

/** Degree asked as a requirement ("bachelor's degree required", "licenciatura obrigatória"). Highest level named wins. */
const DEGREE: { level: Education; re: RegExp }[] = [
  { level: "phd", re: /\b(?:ph\.? ?d|doctorate|doutoramento|doctorado)\b/gi },
  { level: "master", re: /\b(?:master'?s(?: degree)?|msc|mestrado|m[aá]ster(?: universit[aá]rio)?)\b/gi },
  { level: "bachelor", re: /\b(?:bachelor'?s(?: degree)?|bsc|licenciatura|grado universitario|university degree|college degree)\b/gi },
];
/**
 * The degree is not a hard requirement when the posting offers an alternative or only prefers it (QA I2 of APP-546):
 * "or equivalent (practical) experience", "preferred", "a plus", "nice to have", "ou experiência equivalente",
 * "valorizado", "preferible"… Checked on the line of the degree and just after it.
 */
const DEGREE_ALT = /\b(?:or (?:an? )?(?:equivalent|comparable|relevant|similar)\b|equivalent (?:practical |professional |work |industry )?experience|or higher education equivalent|preferred|preferably|preferable|is a plus|a plus|an advantage|nice[- ]to[- ]have|desirable|ideally|bonus|ou (?:experi[eê]ncia )?equivalente|valorizad[oa]s?|preferencial(?:mente)?|mais[- ]valia|desej[aá]vel|o (?:experiencia )?equivalente|preferible|preferiblemente|deseable|se valorar[aá]|valorable|valorad[oa])\b/i;
function degreeRequired(text: string, re: RegExp): boolean {
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const start = Math.max(0, m.index - 80);
    const around = text.slice(start, m.index + m[0].length + 80);
    const need = around.match(NEEDED);
    if (!need || NEGATED.test(around.slice(Math.max(0, (need.index ?? 0) - 40), need.index ?? 0))) continue;
    // The degree's own line (from the last line break / bullet before it) and up to 140 characters after it.
    const lineStart = Math.max(text.lastIndexOf("\n", m.index), text.lastIndexOf("•", m.index), 0);
    const tail = text.slice(lineStart, m.index + m[0].length + 140);
    if (DEGREE_ALT.test(tail)) continue;
    return true;
  }
  return false;
}
const EDU_RANK: Record<Education, number> = { secondary: 0, vocational: 1, bachelor: 2, master: 3, phd: 4 };
const SCHEDULE_PATTERNS: Record<Schedule, RegExp> = {
  weekends: /\b(?:weekends?|fins? de semana|fines de semana)\b/gi,
  nights: /\b(?:night shifts?|overnight shifts?|turnos? da noite|turno noturno|hor[aá]rio noturno|turnos? de noche|turno nocturno)\b/gi,
};
/** "Start immediately" / "início imediato" / "incorporación inmediata". */
const START_NOW = /\b(?:start(?:ing)? (?:immediately|asap|right away)|immediate start|available immediately|in[ií]cio imediato|disponibilidade imediata|incorporaci[oó]n inmediata|disponibilidad inmediata)\b/i;
/**
 * Explicit offers to adapt the process (QA M6 of APP-546): "let us know if you need adjustments", "accommodations during
 * the interview", "adaptações no processo". Not the generic EEO line ("we provide reasonable accommodation…"), which is in
 * almost every US posting and tells the person nothing.
 */
const INCLUSIVE = [
  /\b(?:let us know|tell us|inform us|reach out to us|contact us)\b[^.\n]{0,80}\b(?:adjustments?|accommodations?|accessibility (?:needs|requirements))\b/i,
  /\b(?:adjustments?|accommodations?)\s+(?:during|for|in|throughout)\s+(?:the\s+|our\s+)?(?:interviews?|interview process|recruitment|hiring process|selection process|assessments?)\b/i,
  /\b(?:neurodivergent|neurodiverse)[- ](?:friendly|candidates|applicants)\b|\bdisability confident\b|\baccessibility needs\b/i,
  /\badapta[cç](?:[aã]o|[oõ]es)\s+(?:no|ao|durante o|para o)\s+processo\b|\bajustes?\s+(?:no|durante o)\s+processo\b|\bpessoas com defici[eê]ncia s[aã]o (?:bem-vindas|encorajadas)\b/i,
  /\badaptaciones?\s+(?:en|durante)\s+el\s+proceso\b|\bajustes?\s+(?:en|durante)\s+el\s+proceso\b|\bpersonas con discapacidad (?:son bienvenidas|animamos)\b/i,
];
const ROLE_NOUN = "(?:software |data |machine learning |ml |ai |product |ux |ui |security |backend |back-end |frontend |front-end |full[- ]?stack |research |platform |cloud |devops |mobile |qa |test |site reliability |systems? |solutions? |network )?(?:engineer|scientist|designer|architect|developer|researcher|analyst|product manager|programmer|consultant|writer|editor|accountant|manager|recruiter|counsel|attorney|nurse|teacher)s?";
/**
 * Job title level (QA I3 of APP-546): only explicit level words in the role position. "Senior/Sr." anywhere; "Staff" and
 * "Principal" only before an engineering/design/research role ("Staff Engineer", not "Staff Accountant"); "Lead" only as
 * "Lead <role>" or "<team> Lead" ("Lead Generation" is not a level); "Head of …" and "Director" only at the start of the
 * title. Anything else → null: no note and no reordering.
 */
const SENIOR_TITLE = [
  /\b(?:senior|s[eé]nior|snr)\b(?!\s+(?:living|care|citizens?|home))/i,
  /\bsr\.?(?=\s)/i,
  /\b(?:staff|principal)\s+(?:software |data |machine learning |ml |ai |product |ux |ui |security |backend |frontend |full[- ]?stack |research |platform |cloud |site reliability |systems? )?(?:engineer|scientist|designer|architect|developer|researcher|product manager)s?\b/i,
  new RegExp(`\\blead\\s+${ROLE_NOUN}\\b`, "i"),
  /\b(?:team|tech|technical|engineering|design|product|project|data|qa|ux|ui|frontend|backend|content|research)\s+lead\b/i,
  /^\s*(?:head of|director\b|diretora?\b|directora?\b)/i,
  // APP-551: executive titles anywhere ("SVP, Design", "Chief Design Officer").
  /\b(?:vp|svp|evp|vice president|chief [a-z]+ officer)\b/i,
];
const JUNIOR_TITLE = /\b(?:junior|jr\.?(?=\s|$)|j[uú]nior|interns?|internship|trainee|entry[- ]level|early[- ]career|new grad(?:uate)?|graduate (?:program(?:me)?|scheme|engineer|analyst|developer|trainee|role)|est[aá]gi[oá]ri[oa]|est[aá]gio|becari[oa]|pr[aá]cticas)\b/i;
export function titleLevel(title: string): "senior" | "junior" | null {
  if (SENIOR_TITLE.some((re) => re.test(title))) return "senior";
  if (JUNIOR_TITLE.test(title)) return "junior";
  return null;
}
const LEVEL_RANK: Record<Seniority, number> = { intern: 0, junior: 1, mid: 2, senior: 3, lead: 4, director: 5 };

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
 * Hints for the job panel (APP-544, extended in APP-546 C): what the posting says and the person said differently.
 * Only from the posting's own words in context, the role's key facts and its title; nothing for a question the person
 * skipped (no answer = no claim).
 */
export function profileHints(text: string, p: HintPrefs, job?: { title?: string; hoursPerWeek?: string | null }): ProfileHint[] {
  const out: ProfileHint[] = [];
  if (p.equipment) {
    for (const k of EQUIPMENT) if (!p.equipment.includes(k) && needs(text, EQUIP_PATTERNS[k])) out.push({ kind: k });
  }
  if (p.experience) {
    const m = YEARS.map((re) => text.match(re)).find(Boolean);
    const asks = m ? Number(m[1]) : 0;
    if (asks > 0 && asks <= 30 && asks > MAX_YEARS[p.experience]) out.push({ kind: "years", asks, have: p.experience });
  }
  // APP-546 C · a degree asked as a requirement, above the level the person has.
  if (p.education) {
    const asked = DEGREE.find((d) => degreeRequired(text, d.re));
    if (asked && EDU_RANK[asked.level] > EDU_RANK[p.education]) out.push({ kind: "degree", asks: asked.level, have: p.education });
  }
  // Weekend or night work required and the person did not tick it.
  if (p.schedules) {
    for (const k of SCHEDULES) if (!p.schedules.includes(k) && needs(text, SCHEDULE_PATTERNS[k])) out.push({ kind: k });
  }
  // "Start immediately" while the person said later or has a notice period of a month or more.
  const late = (p.startWhen != null && p.startWhen !== "now") || p.notice === "m1" || p.notice === "m2" || p.notice === "m3p";
  if (late && START_NOW.test(text)) out.push({ kind: "startNow" });
  // The role's minimum hours a week (key fact "10-20") above what the person has.
  if (p.hoursPerWeek && job?.hoursPerWeek) {
    const min = Number(job.hoursPerWeek.split("-")[0]);
    if (min > 0 && min > p.hoursPerWeek) out.push({ kind: "hours", asks: min, have: p.hoursPerWeek });
  }
  // A title level far from the person's (a junior on a senior role, a senior on an internship).
  if (p.seniority && job?.title) {
    const lv = titleLevel(job.title);
    const r = LEVEL_RANK[p.seniority];
    if (lv === "senior" && r <= LEVEL_RANK.junior) out.push({ kind: "level", asks: "senior", have: p.seniority });
    if (lv === "junior" && r >= LEVEL_RANK.senior) out.push({ kind: "level", asks: "junior", have: p.seniority });
  }
  if (p.inclusive && INCLUSIVE.some((re) => re.test(text))) out.push({ kind: "inclusive" });
  return out;
}

/** A title level far from the person's: ordered after other fits (a note, never hidden). */
export function levelGap(title: string, seniority: Seniority | null): boolean {
  if (!seniority) return false;
  const lv = titleLevel(title);
  const r = LEVEL_RANK[seniority];
  return (lv === "senior" && r <= LEVEL_RANK.junior) || (lv === "junior" && r >= LEVEL_RANK.senior);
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

/**
 * Hoje (APP-546 C): a tip that follows the person's situation and how long they have been looking. Searching for six
 * months or more says so first (urgency); a student gets first-job advice; someone returning, a fresh-start tip; someone
 * employed, a quiet-search tip. Null when unanswered.
 */
export type SituationTip = "longSearch" | "student" | "returning" | "employed" | "unemployed";
export function situationTip(situation: Situation | null, searching: Searching | null): SituationTip | null {
  if (searching === "m6p") return "longSearch";
  if (!situation) return null;
  return situation;
}
