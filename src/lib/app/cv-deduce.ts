import { looksLikeTitle } from "@/lib/cv/role-words";
import { fold } from "@/lib/cv/rules";
import type { ProfileDraft } from "./profile";
import { type Education, type Experience, type Seniority, MAX_TITLES, TITLE_MAX_LEN } from "./profile-wizard";

/**
 * What a read CV says about the person beyond its lines (Pedro 16/12, "Só regras + ESCO", "Gravar e mostrar"): main
 * profession, level, years of experience and schooling, and the job titles to look for. Pure: the ESCO lookup is passed
 * in (the server's index), so it runs the same in tests. Every field can be null: nothing is guessed without a sign in
 * the CV. The import saves them only where the profile has no answer yet, marked as read from the CV, editable.
 */
export type CvDeduced = {
  profession: string | null;
  professionEsco: string | null;
  seniority: Seniority | null;
  experience: Experience | null;
  educationLevel: Education | null;
  targetTitles: string[];
  /** Months of work in the CV (overlapping roles counted once); shown as "≈ N anos". */
  months: number | null;
};

export type OccupationLookup = (title: string) => { id: string; label: string } | null;

/** "Product Designer · Design Lead — UX/UI" → ["Product Designer", "Design Lead", "UX/UI"]. */
const segments = (s: string) => s.split(/\s+[·|—–]\s+|\s+-\s+|,\s+|\s+\/\s+/).map((x) => x.trim()).filter(Boolean);
/** The job part of a title ("Data Annotation Specialist — Linguistics" → "Data Annotation Specialist"). */
const mainTitle = (t: string) => segments(t)[0] ?? t.trim();
/** Seniority and contract words around a job name ("Senior", "Estagiário de", "(m/f)") are not part of the profession. */
const bareJob = (t: string) =>
  t
    .replace(/\((?:m\/f|h\/m|f\/m|m\/w)\)/gi, "")
    .replace(/^(?:senior|sénior|snr|sr\.?|junior|júnior|jr\.?|principal|staff|trainee)\s+/i, "")
    .replace(/\s+(?:senior|sénior|sr\.?|junior|júnior|jr\.?|ii|iii|iv|i)$/i, "")
    .trim();

type Role = ProfileDraft["experiences"][number];
const ym = (s: string | null) => (s && /^\d{4}-\d{2}$/.test(s) ? +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1) : null);

/** Current roles first, then by start date, newest first. */
function recent(roles: Role[]): Role[] {
  return [...roles].sort((a, b) => Number(b.current) - Number(a.current) || (ym(b.startDate) ?? -1) - (ym(a.startDate) ?? -1));
}

const LEVEL_WORDS: [Seniority, RegExp][] = [
  ["director", /\b(director|diretor|directeur|direktor|direttore|vp|vice[- ]president|vice[- ]presidente|ceo|cto|cfo|coo|cmo|cpo|chief|head of|managing partner|socio[- ]gerente|administrador executivo)\b/],
  ["lead", /\b(lead|leader|lider|head|chefe|jefe|chef de|coordenador|coordenadora|coordinador|coordinadora|supervisor|supervisora|encarregado|encarregada|encargado|encargada|team ?lead|gerente|responsavel de|responsable de|principal)\b/],
  ["senior", /\b(senior|snr|sr|staff|especialista senior|associada senior|associado senior)\b/],
  ["junior", /\b(junior|jr|assistente|asistente|assistant|auxiliar|ajudante|ayudante)\b/],
  ["intern", /\b(intern|internship|estagiario|estagiaria|estagio|becario|becaria|practicas|trainee|apprentice|aprendiz|stagiaire|praktikant|tirocinante)\b/],
];

/** Level from the words of a title ("Enfermeira Especialista" → none; "Head Chef" → lead; "Marketing Intern" → intern). */
export function levelOfTitle(title: string): Seniority | null {
  const f = fold(title);
  // "Sous Chef", "Chef de partie" are cooks, not leads; "Head Chef" is.
  const g = f.replace(/\bsous[- ]chef\b|\bchef de (partie|rang)\b/g, " ");
  for (const [level, re] of LEVEL_WORDS) if (re.test(g)) return level;
  return null;
}

/** Months covered by the roles, overlaps counted once (a role with no end and not current counts as its start month). */
export function workMonths(roles: Role[], now: Date): number | null {
  const nowYm = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const spans = roles
    .map((r) => {
      const s = ym(r.startDate);
      if (s === null) return null;
      const e = r.current ? nowYm : (ym(r.endDate) ?? s);
      return [s, Math.max(s, Math.min(e, nowYm))] as const;
    })
    .filter((x): x is readonly [number, number] => !!x)
    .sort((a, b) => a[0] - b[0]);
  if (!spans.length) return null;
  let total = 0;
  let [cs, ce] = spans[0];
  for (const [s, e] of spans.slice(1)) {
    if (s <= ce + 1) ce = Math.max(ce, e);
    else {
      total += ce - cs + 1;
      [cs, ce] = [s, e];
    }
  }
  return total + (ce - cs + 1);
}

export const experienceBand = (months: number | null): Experience | null =>
  months === null ? null : months < 12 ? "lt1" : months < 36 ? "y1_3" : months < 60 ? "y3_5" : "y5p";

const EDU: [Education, RegExp][] = [
  ["phd", /\b(phd|ph\.?d|doctorate|doctoral|doutoramento|doutorado|doctorado|doctorat|promotion|dottorato)\b/],
  ["master", /\b(master'?s?|masters|mestrado|mestre|master|msc|m\.sc|m\.a\.|ma in|mba|m\.?tech|m\.?eng|meng|maestria|magister|laurea magistrale)\b/],
  ["bachelor", /\b(bachelor'?s?|licenciatura|licenciado|licenciada|bacharelato|bacharel|grado en|grado|graduacao|undergraduate|bsc|b\.sc|b\.a\.|ba in|ba \(|b\.?tech|b\.?eng|beng|b\.?com|degree|diplome d'ingenieur|laurea|pos[- ]graduacao|postgraduate|post-graduate|posgrado|engenharia|ingenieria)\b/],
  ["vocational", /\b(ctesp|curso profissional|curso tecnico|curso de especializacao tecnologica|ciclo formativo|fp grado|grado medio|grado superior|formacion profesional|vocational|diploma|certificado de profissionalizacao|nivel 4|nvq|btec|apprenticeship|aprendizagem|cap|bts)\b/],
  ["secondary", /\b(12\.?\s*[ºo°]?\s*ano|ensino secundario|escola secundaria|secundario|high school|secondary school|bachillerato|eso|a-levels?|gcse|ged|baccalaureat|abitur|maturita|liceu)\b/],
];

/** Highest schooling named in the education lines (school and degree read together). */
export function educationLevelOf(education: ProfileDraft["education"]): Education | null {
  let best: Education | null = null;
  const order: Education[] = ["secondary", "vocational", "bachelor", "master", "phd"];
  for (const e of education) {
    const f = fold(`${e.degree} ${e.school}`);
    // "Graduado en ESO" is secondary, not a degree; "Pós-graduação" counts as a degree.
    const hit = EDU.find(([, re]) => re.test(f))?.[0] ?? null;
    if (hit && (!best || order.indexOf(hit) > order.indexOf(best))) best = hit;
  }
  return best;
}

export function deduceFromDraft(draft: ProfileDraft, lookup: OccupationLookup, now = new Date()): CvDeduced {
  const roles = recent(draft.experiences.filter((r) => r.title && r.title !== "—"));
  // The headline is how the person names themself ("Enfermeira de Cuidados Intensivos", "Product Designer · Design Lead");
  // its job-like parts come first, then the titles of the latest roles.
  const fromHeadline = segments(draft.headline).filter((s) => s.split(/\s+/).length <= 6 && looksLikeTitle(s));
  const fromRoles = roles.map((r) => mainTitle(r.title)).filter((t) => t.split(/\s+/).length <= 8);
  const candidates = [...fromHeadline, ...fromRoles].map((t) => t.slice(0, TITLE_MAX_LEN).trim()).filter(Boolean);
  const titles: string[] = [];
  for (const t of candidates) if (!titles.some((x) => fold(x) === fold(t))) titles.push(t);

  let profession: string | null = null;
  let professionEsco: string | null = null;
  for (const t of titles.slice(0, 3)) {
    const hit = lookup(bareJob(t));
    if (hit) {
      profession = bareJob(t);
      professionEsco = hit.id;
      break;
    }
  }
  if (!profession && titles[0]) profession = bareJob(titles[0]);

  const months = workMonths(draft.experiences, now);
  // Level: the words of the current (or latest) titles, highest first; else the years.
  const current = roles.filter((r) => r.current);
  const levelFrom = (current.length ? current : roles.slice(0, 1)).map((r) => r.title).concat(fromHeadline);
  const order: Seniority[] = ["intern", "junior", "mid", "senior", "lead", "director"];
  let seniority: Seniority | null = null;
  for (const t of levelFrom) {
    const l = levelOfTitle(t);
    if (l && (!seniority || order.indexOf(l) > order.indexOf(seniority))) seniority = l;
  }
  // An internship next to a real job (or after years of work) does not make the person an intern.
  if ((seniority === "intern" || seniority === "junior") && months !== null && months >= 60) seniority = "senior";
  if (!seniority && months !== null) seniority = months < 24 ? "junior" : months < 60 ? "mid" : "senior";

  return {
    profession: profession ? profession.slice(0, 120) : null,
    professionEsco,
    seniority,
    experience: experienceBand(months),
    educationLevel: educationLevelOf(draft.education),
    targetTitles: titles.slice(0, Math.min(3, MAX_TITLES)),
    months,
  };
}
