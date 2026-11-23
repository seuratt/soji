import type { CvStructure } from "./structure";
import { fold } from "./rules";

export type Lang = "en" | "pt" | "es";
export type SectionKey = "summary" | "experience" | "education" | "skills" | "languages";

const MONTHS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  pt: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
};
const ALIAS: Record<string, number> = {
  jan: 1, janeiro: 1, january: 1, enero: 1, ene: 1, feb: 2, fev: 2, fevereiro: 2, february: 2, febrero: 2, mar: 3, march: 3, marco: 3, marzo: 3,
  apr: 4, abr: 4, april: 4, abril: 4, may: 5, mai: 5, maio: 5, mayo: 5, jun: 6, june: 6, junho: 6, junio: 6, jul: 7, july: 7, julho: 7, julio: 7,
  aug: 8, ago: 8, august: 8, agosto: 8, sep: 9, sept: 9, set: 9, september: 9, setembro: 9, septiembre: 9, oct: 10, out: 10, october: 10, outubro: 10, octubre: 10,
  nov: 11, november: 11, novembro: 11, noviembre: 11, dec: 12, dez: 12, dic: 12, december: 12, dezembro: 12, diciembre: 12,
};
const PRESENT: Record<Lang, string> = { en: "Present", pt: "Atual", es: "Actual" };
const PRESENT_RE = /^(present|current|now|atual|atualmente|presente|actual|hoje|ahora)$/i;

export type ParsedDate = { year: number; month: number | null } | "present" | null;

/** Reads one date as written ("Mar 2021", "03/2021", "2021", "Present"). Anything else is null: we never guess a date. */
export function readDate(raw: string): ParsedDate {
  const s = fold(raw.trim()).replace(/[.,]/g, "");
  if (!s) return null;
  if (PRESENT_RE.test(s)) return "present";
  const year = s.match(/\b(19|20)\d{2}\b/)?.[0];
  if (!year) return null;
  const num = s.match(/\b(\d{1,2})[/-]((?:19|20)\d{2})\b/);
  if (num && Number(num[1]) >= 1 && Number(num[1]) <= 12) return { year: Number(year), month: Number(num[1]) };
  const word = s.split(/\s+/).find((w) => ALIAS[w.replace(/[^a-z]/g, "")] !== undefined);
  return { year: Number(year), month: word ? ALIAS[word.replace(/[^a-z]/g, "")] : null };
}

export type DateStyle = "month-year" | "year";

/** The date as one consistent style. "year" drops the month; "month-year" keeps it (and falls back to the year when the month was never written). */
export function writeDate(d: ParsedDate, style: DateStyle, lang: Lang): string {
  if (d === "present") return PRESENT[lang];
  if (!d) return "";
  return style === "month-year" && d.month ? `${MONTHS[lang][d.month - 1]} ${d.year}` : String(d.year);
}

/** Which style most roles already use; month-year wins ties because it carries more information. */
export function dominantDateStyle(s: CvStructure): DateStyle {
  let withMonth = 0;
  let yearOnly = 0;
  for (const r of s.experience) for (const x of [r.start, r.end]) {
    const d = readDate(x);
    if (d && d !== "present") d.month ? withMonth++ : yearOnly++;
  }
  return yearOnly > withMonth ? "year" : "month-year";
}

/** How many role dates would change if everything used one style. Zero means the dates are already consistent. */
export function dateChanges(s: CvStructure, style: DateStyle, lang: Lang) {
  const out: { role: number; field: "start" | "end"; from: string; to: string }[] = [];
  s.experience.forEach((r, i) => {
    for (const field of ["start", "end"] as const) {
      const d = readDate(r[field]);
      const to = writeDate(d, style, lang);
      if (d && to && to !== r[field].trim()) out.push({ role: i, field, from: r[field], to });
    }
  });
  return out;
}

/** Roles whose end is before their start, or whose start is in the future: the person has to look at these, we cannot fix them. */
export function impossibleDates(s: CvStructure, now = new Date()) {
  const idx = (d: ParsedDate) => (d && d !== "present" ? d.year * 12 + ((d.month ?? 6) - 1) : null);
  const t = now.getFullYear() * 12 + now.getMonth();
  return s.experience.flatMap((r, i) => {
    const a = idx(readDate(r.start));
    const e = readDate(r.end);
    const b = e === "present" ? t : idx(e);
    return a !== null && b !== null && (b < a || a > t + 6) ? [i] : [];
  });
}

/** Whole years of experience from the earliest start to the latest end, or null when no start date was read. */
export function yearsOfExperience(s: CvStructure, now = new Date()): number | null {
  const starts = s.experience.map((r) => readDate(r.start)).filter((d): d is { year: number; month: number | null } => !!d && d !== "present");
  if (starts.length === 0) return null;
  const first = Math.min(...starts.map((d) => d.year));
  return Math.max(0, now.getFullYear() - first);
}

/** Section order by career stage: someone starting out leads with education, otherwise experience comes first. */
export function suggestedOrder(s: CvStructure, now = new Date()): SectionKey[] {
  const years = yearsOfExperience(s, now) ?? 0;
  const base: SectionKey[] = years < 2 && s.education.length > 0 ? ["summary", "education", "experience", "skills", "languages"] : ["summary", "experience", "education", "skills", "languages"];
  return base;
}

const T = {
  en: {
    a: (p: { role: string; years: number | null; skills: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` with ${p.years}+ years of experience` : ""}${p.skills.length ? `, skilled in ${list(p.skills, "and")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    b: (p: { role: string; years: number | null; companies: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` with ${p.years}+ years in the field` : ""}${p.companies.length ? `, most recently at ${list(p.companies.slice(0, 2), "and")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    c: (p: { role: string; skills: string[]; where: string }) => `${p.role}${p.skills[0] ? ` focused on ${p.skills[0]}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    remote: "Open to remote roles.",
    country: (c: string) => `Open to roles in ${c}.`,
  },
  pt: {
    a: (p: { role: string; years: number | null; skills: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` com mais de ${p.years} anos de experiência` : ""}${p.skills.length ? `, com competências em ${list(p.skills, "e")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    b: (p: { role: string; years: number | null; companies: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` com mais de ${p.years} anos na área` : ""}${p.companies.length ? `, mais recentemente em ${list(p.companies.slice(0, 2), "e")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    c: (p: { role: string; skills: string[]; where: string }) => `${p.role}${p.skills[0] ? ` com foco em ${p.skills[0]}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    remote: "Disponível para trabalho remoto.",
    country: (c: string) => `Disponível para vagas em ${c}.`,
  },
  es: {
    a: (p: { role: string; years: number | null; skills: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` con más de ${p.years} años de experiencia` : ""}${p.skills.length ? `, con competencias en ${list(p.skills, "y")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    b: (p: { role: string; years: number | null; companies: string[]; where: string }) => `${p.role}${p.years && p.years >= 1 ? ` con más de ${p.years} años en el sector` : ""}${p.companies.length ? `, más recientemente en ${list(p.companies.slice(0, 2), "y")}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    c: (p: { role: string; skills: string[]; where: string }) => `${p.role}${p.skills[0] ? ` enfocado en ${p.skills[0]}` : ""}.${p.where ? ` ${p.where}` : ""}`,
    remote: "Disponible para trabajo remoto.",
    country: (c: string) => `Disponible para puestos en ${c}.`,
  },
} as const;

function list(items: string[], and: string) {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}

/**
 * Up to three summaries built only from what the CV already says: the chosen role, the years (from the dates), the first skills and the latest employers.
 * Nothing is added that is not in the CV; the person picks one or edits it.
 */
export function summaryVariants(s: CvStructure, opts: { role: string; lang: Lang; remote: boolean; countryName?: string }, now = new Date()): string[] {
  const t = T[opts.lang];
  const role = opts.role.trim();
  if (!role) return [];
  const years = yearsOfExperience(s, now);
  const skills = s.skills.slice(0, 3);
  const companies = s.experience.map((r) => r.company).filter(Boolean);
  const where = opts.remote ? t.remote : opts.countryName ? t.country(opts.countryName) : "";
  const out = [t.a({ role, years, skills, where }), companies.length ? t.b({ role, years, companies, where }) : "", t.c({ role, skills, where })].map((x) => x.replace(/\s+/g, " ").trim());
  return [...new Set(out.filter(Boolean))];
}

const GERUND = /^(managing|leading|developing|creating|designing|building|writing|reviewing|testing|preparing|handling|supporting|coordinating|maintaining|analy[sz]ing|delivering|running|organi[sz]ing|ensuring|providing|working|helping|implementing|monitoring|training|planning)$/;

const WEAK_START: { re: RegExp; verbs: Record<Lang, string[]> }[] = [
  { re: /^(responsible for|duties included|in charge of)\s+/i, verbs: { en: ["Managed", "Led", "Handled"], pt: ["Geri", "Liderei", "Coordenei"], es: ["Gestioné", "Lideré", "Coordiné"] } },
  { re: /^(helped (?:with|to)|assisted (?:with|in))\s+/i, verbs: { en: ["Supported", "Contributed to", "Assisted with"], pt: ["Apoiei", "Contribuí para", "Colaborei em"], es: ["Apoyé", "Contribuí a", "Colaboré en"] } },
  { re: /^(worked on|involved in)\s+/i, verbs: { en: ["Developed", "Delivered", "Built"], pt: ["Desenvolvi", "Entreguei", "Construí"], es: ["Desarrollé", "Entregué", "Construí"] } },
  { re: /^(responsável por|responsavel por|encarregado de|encargado de|responsable de)\s+/i, verbs: { en: ["Managed", "Led", "Handled"], pt: ["Geri", "Liderei", "Coordenei"], es: ["Gestioné", "Lideré", "Coordiné"] } },
];

/**
 * Replacements for a weak opening ("Responsible for…"). The rest of the sentence is kept as it is, and nothing is offered when it starts with a verb form
 * (a gerund, or a Portuguese/Spanish infinitive), because a verb glued to a verb would read badly: the person writes those themselves.
 */
export function weakOpeningFixes(bullet: string, lang: Lang): string[] {
  for (const w of WEAK_START) {
    const m = bullet.match(w.re);
    if (!m) continue;
    const rest = bullet.slice(m[0].length).trim();
    const first = rest.split(/\s+/)[0]?.toLowerCase() ?? "";
    if (!rest || GERUND.test(first) || (first.length >= 5 && /(ar|er|ir|ando|endo|indo)$/.test(first))) return [];
    const lowered = /^[\p{Lu}]{2,}/u.test(rest) ? rest : rest.charAt(0).toLowerCase() + rest.slice(1);
    return w.verbs[lang].map((v) => `${v} ${lowered}`);
  }
  return [];
}
