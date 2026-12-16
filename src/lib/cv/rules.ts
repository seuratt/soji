import { bulletEvidence, openingTense, opensWithAction } from "./evidence";
import type { ExtractResult } from "./extract";
import type { TargetField } from "./constants";

export type Category = "A" | "B" | "C" | "D" | "E" | "F";
export type Severity = "critical" | "warning" | "info";
export type Finding = {
  id: string;
  category: Category;
  severity: Severity;
  penalty: number;
  /** Convention that matters for English-language applications (photo, birth date, IDs...). */
  regional?: boolean;
  params?: Record<string, string | number>;
  /** Advice without a deduction (privacy and optional details). */
  advisory?: boolean;
};

export type RuleInput = {
  extract: ExtractResult;
  field: TargetField;
  cvLanguage: string;
  fileType: "pdf" | "docx" | "text";
  /** Name and size of the uploaded file; null for pasted text. */
  fileName?: string | null;
  fileSize?: number | null;
  /** What the person is looking for (wizard). Null when the questions were skipped: the remote and AI fit is then not evaluated. */
  /** Possible typing slips found by the offline spell check (lib/cv/spell.ts); undefined or null when it did not run. */
  typos?: { words: string[]; count: number } | null;
  goal?: "ai_training" | "remote_general" | "both" | "unsure" | null;
};

export type Signals = { remote: boolean; expert: boolean; ai: boolean; english: boolean; availability: boolean; samples: boolean };

/** Lowercase and drop Latin accents, so "Experiência", "experiencia" and "EXPERIENCE" meet. Devanagari is left alone. */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const SECTION = {
  experience: /^(work |professional |employment |relevant |career )?(experience|history|work history|employment history|career history|historial laboral|historial profesional|percurso profissional|trayectoria profesional|experiencia|experiencia profissional|experiencia laboral|experiencia profesional|historico profissional|experience professionnelle|berufserfahrung|arbeitserfahrung|esperienza|esperienza lavorativa|esperienze professionali|अनुभव|कार्य अनुभव)$/,
  education: /^(education|education and training|academic background|qualifications|academic qualifications|habilitacoes|habilitacoes literarias|habilitacoes academicas|formacao academica e profissional|estudios|formacion y estudios|formacao|formacao academica|educacao|educacion|formacion|formacion academica|education et formation|formation|ausbildung|bildung|studium|istruzione|formazione|शिक्षा|शैक्षणिक योग्यता)$/,
  skills: /^(skills|key skills|core skills|technical skills|skills and tools|tools|tools and technologies|technologies|competencies|core competencies|competencias pessoais|competencias profissionais|conhecimentos|conhecimentos tecnicos|ferramentas|aptitudes|conocimientos|herramientas|competencias|competencias tecnicas|habilidades|competences|competences cles|kenntnisse|fahigkeiten|fertigkeiten|competenze|कौशल|कौशल और योग्यता)$/,
  summary: /^(summary|professional summary|executive summary|career summary|profile|professional profile|personal profile|about me|about|objective|career objective|resumo|resumo profissional|perfil|perfil profissional|sobre mim|resumen|resumen profesional|sobre mi|profil|a propos|zusammenfassung|uber mich|riepilogo|profilo|chi sono|सारांश|परिचय)$/,
} as const;
type SectionKey = keyof typeof SECTION;

export const isHeader = (line: string): SectionKey | null => {
  const l = fold(line).replace(/[:\-–—_•·*#|]+/g, " ").replace(/\s+/g, " ").trim();
  if (l.length < 3 || l.length > 40) return null;
  for (const k of Object.keys(SECTION) as SectionKey[]) if (SECTION[k].test(l)) return k;
  return null;
};

export type Parsed = {
  lines: string[];
  words: number;
  sections: Partial<Record<SectionKey, number>>;
  experienceLines: string[];
  bullets: string[];
};

export const BULLET = /^\s*([•·▪●◦■□‣⁃\-–—*]|\d+[.)])\s+/;
/** Words a sentence does not end on: a bullet ending with one continues on the next line. */
const CONTINUES = /\b(and|or|of|to|the|a|an|in|on|for|with|by|from|how|is|are|that|which|into|across|e|de|da|do|para|com|em|y|del|con|en|por)$/i;

/**
 * A "bullet" that is really a project or role heading ("Program X, Product Design, Design Lead"): mostly capitalised words and no sentence end.
 * Such lines are not achievement statements and must not count as bullets.
 */
const PROJECT_WORD = /\b(program|programme|project|platform|system|app|application|tool|initiative|study|thesis|research|dashboard|website|portal|pipeline|model|programa|projeto|proyecto|plataforma|sistema)\b/i;

export function isTitleLike(b: string) {
  const words = b.trim().split(/\s+/).filter(Boolean);
  // "Criminal investigation digitalization program — role, year": a short project name before a dash, with no action verb.
  const head = b.trim().match(/^(.{3,80}?)\s[—–]\s/)?.[1];
  if (head && head.split(/\s+/).length <= 8 && PROJECT_WORD.test(head) && !/^\p{L}+(ed|ou|ei)\b/iu.test(head)) return true;
  if (words.length < 3 || /[.!?]$/.test(b.trim())) return false;
  const caps = words.filter((w) => /^[\p{Lu}\d(\/&]/u.test(w) || /^[—–|&\/-]$/.test(w)).length;
  return caps / words.length >= 0.7;
}

/** A summary written without a heading: a paragraph of 20+ words near the top. A PDF often breaks it into lines of 9-18 words, so consecutive prose lines are joined first. */
export function hasSummaryParagraph(lines: string[]) {
  let words = 0;
  for (const raw of lines.slice(0, 30)) {
    const l = raw.trim();
    const prose = l.length > 0 && !BULLET.test(l) && !isHeader(l) && !/@|\||https?:\/\//.test(l) && (l.match(/·/g) ?? []).length < 2 && l.split(/\s+/).length >= 4;
    if (prose) {
      words += l.split(/\s+/).length;
      if (words >= 20) return true;
    } else words = 0;
  }
  return false;
}

export function parse(text: string): Parsed {
  const lines = text.split("\n").map((l) => l.trimEnd());
  const sections: Partial<Record<SectionKey, number>> = {};
  const marks: { key: SectionKey | "other"; at: number }[] = [];
  lines.forEach((l, i) => {
    const k = isHeader(l);
    if (!k && /^(projects?|languages?|strengths|certifications?|certificates?|interests|references|publications|years of experience with tools|projetos|idiomas|linguas|certificacoes|proyectos|fortalezas)$/i.test(fold(l.trim()))) marks.push({ key: "other", at: i });
    if (k) {
      if (sections[k] === undefined) sections[k] = i;
      marks.push({ key: k, at: i });
    }
  });
  const expStart = sections.experience;
  let experienceLines: string[] = [];
  if (expStart !== undefined) {
    const next = marks.find((m) => m.at > expStart && m.key !== "experience");
    experienceLines = lines.slice(expStart + 1, next ? next.at : undefined);
  } else {
    experienceLines = lines; // no clear section: judge the whole text
  }
  const content = experienceLines.filter((l) => l.trim());
  // A bullet that wraps onto the next line in the PDF is joined back: the next line continues it when it starts in lower case
  // or the bullet ends on a word that cannot end a sentence ("…directly informing how AI is").
  const joined: string[] = [];
  let open = false;
  for (const l of content) {
    const t = l.trim();
    if (BULLET.test(l)) {
      joined.push(t.replace(BULLET, "").trim());
      open = true;
    } else if (open && joined.length && !isHeader(l) && (/^[\p{Ll}(%]/u.test(t) || CONTINUES.test(joined[joined.length - 1]))) {
      joined[joined.length - 1] += ` ${t}`;
    } else open = false;
  }
  const bullets = joined.filter((b) => !isTitleLike(b));
  // Without bullet markers (pasted text), long lines are the closest thing to achievement statements.
  const sentences = bullets.length >= 3 ? bullets : content.filter((l) => l.trim().split(/\s+/).length >= 8);
  return { lines, words: text.split(/\s+/).filter(Boolean).length, sections, experienceLines, bullets: sentences.filter((b) => b.trim().split(/\s+/).length >= 3) };
}

const has = (text: string, re: RegExp) => re.test(text);
const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+|00)?\d[\d\s().-]{7,}\d/;
const URLISH = /(https?:\/\/|www\.|linkedin\.com|github\.com|gitlab\.com|behance\.net|dribbble\.com|medium\.com|substack\.com|orcid\.org|researchgate|scholar\.google|doi\.org|\.dev\b|portfolio)/i;

const MONTHS = "jan|feb|fev|mar|apr|abr|may|mai|mag|jun|jul|ago|aug|sep|set|oct|out|ott|nov|dec|dez|dic|janv|fevr|avr|juin|juil|aout|sept|mars|marz|mai|okt|dez|gen|giu|lug|ene|dic";
export const DATE_RANGE = new RegExp(
  `((?:(?:${MONTHS})[a-z]*\\.?\\s+(?:de\\s+)?|\\d{1,2}[/.-])?(?:19|20)\\d{2})\\s*(?:-|–|—|to|a|até|hasta|bis|au|al|a)\\s*((?:(?:${MONTHS})[a-z]*\\.?\\s+(?:de\\s+)?|\\d{1,2}[/.-])?(?:(?:19|20)\\d{2}|presente|present|current|now|today|actualidad|actualmente|actual|atualmente|atual|hoje|hoy|heute|aujourd'hui|oggi|ahora)|presente|present|current|now|today|atualmente|atual|actualidad|actualmente|actual|hoje|hoy|ahora|heute|oggi)`,
  "i",
);

function yearOf(s: string) {
  const m = s.match(/(?:19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

function monthOf(s: string) {
  const f = fold(s);
  const m3 = f.match(new RegExp(`\\b(${MONTHS})`));
  if (m3) {
    const idx = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const alias: Record<string, string> = { fev: "feb", abr: "apr", mai: "may", mag: "may", ago: "aug", set: "sep", out: "oct", ott: "oct", dez: "dec", dic: "dec", gen: "jan", giu: "jun", lug: "jul", ene: "jan", janv: "jan", fevr: "feb", avr: "apr", juin: "jun", juil: "jul", aout: "aug", sept: "sep", mars: "mar", marz: "mar", okt: "oct" };
    const k = alias[m3[1]] ?? m3[1];
    const i = idx.indexOf(k);
    if (i >= 0) return i + 1;
  }
  const n = s.match(/(\d{1,2})[/.-](?:19|20)\d{2}/);
  if (n && Number(n[1]) >= 1 && Number(n[1]) <= 12) return Number(n[1]);
  return null;
}

type Range = { start: number; end: number; startFmt: string };
const NOW = () => new Date().getFullYear() * 12 + new Date().getMonth();
function parseRanges(lines: string[]): Range[] {
  const out: Range[] = [];
  for (const l of lines) {
    const m = l.match(DATE_RANGE);
    if (!m) continue;
    const sy = yearOf(m[1]);
    if (!sy) continue;
    const sm = monthOf(m[1]) ?? 6;
    const ongoing = /present|current|now|actual|atual|presente|heute|aujourd|oggi|ahora/i.test(m[2]);
    const ey = ongoing ? null : yearOf(m[2]);
    const em = ongoing ? null : monthOf(m[2]) ?? 6;
    const end = ongoing ? NOW() : ey ? ey * 12 + (em ?? 6) - 1 : null;
    if (end === null) continue;
    const fmt = /^\s*\d{1,2}[/.-]/.test(m[1]) ? "num" : monthOf(m[1]) && /[a-z]/i.test(m[1]) ? "name" : "year";
    out.push({ start: sy * 12 + sm - 1, end, startFmt: fmt });
  }
  return out;
}

export const WEAK = /\b(responsible for|helped (with|to)|worked on|assisted (with|in)|duties included|in charge of|involved in|encargad[oa] de|responsable de|ayud[eé] (a|con)|trabaj[eé] en|responsavel (por|pela|pelo)|ajudei|trabalhei em|auxiliei|participei de)\b/i;

const CLICHES = /\b(team player|hard[- ]?working|dynamic|go[- ]getter|results[- ]driven|self[- ]motivated|passionate|detail[- ]oriented|think outside the box|proactive|jogador de equipa|trabalhador|dinamico|proativ[oa]|din[aá]mic[oa]|proactiv[oa]|trabajador)\b/gi;
const FILLER = /\b(very|really|various|numerous|several|a lot of|highly|extremely|successfully|etc)\b/gi;

const REMOTE = /\b(remote(ly)?|async(hronous)?|time ?zones?|distributed team|work from home|teletrabalho|remoto|trabajo remoto|fuso hor|zona horaria|home office)\b/i;
const EXPERT = /\b(md|m\.d\.|rn|np|pharmd|dds|dvm|jd|llm|cpa|cfa|acca|phd|ph\.d|msc|m\.sc|mba|licensed|licensure|board[- ]certified|board certification|bar admission|attorney|physician|nurse|engineer|licenciad[oa]|doutor(ado)?|mestrado|m[eé]dic[oa]|enfermeir[oa]|advogad[oa]|abogad[oa]|ingenier[oa]|doctorado|maestr[ií]a)\b/i;
const AI_SIGNS = /\b(annotat\w+|label(l)?ing|rlhf|evaluat\w+|rubric\w*|red[- ]team\w*|prompt(s|ing)?|llms?|large language|data quality|fact[- ]check\w*|content moderation|quality assurance|\bqa\b|linguist\w*|transcri\w+|machine learning|nlp|ai training|model evaluation|anota[cç][aã]o|etiquetad\w+|avalia[cç][aã]o de modelos)\b/i;
const ENGLISH_WORD = /\b(english|ingl[eê]s|anglais|englisch|inglese|अंग्रेज़?ी)\b/i;
const ENGLISH_LEVEL = /\b(c1|c2|b2|ielts|toefl|cambridge|native|fluent|bilingual|proficient|advanced|nativo|fluente|bil[ií]ng[uü]e|avan[cç]ad[oa])\b/i;

/** How the fit-to-goal checks apply: none (no wizard answers), general remote work, or AI training. */
export type FitMode = "none" | "general" | "ai";
/** The impact finding for `supported` bullets with evidence out of `total`. One finding whose cost grows with the share without evidence; null when enough bullets have it. */
export function impactFinding(supported: number, total: number): Finding | null {
  const ratio = supported / total;
  const params = { pct: Math.round(ratio * 100), without: total - supported, total };
  if (ratio < 0.2) return { id: "R-D01", category: "D", severity: "warning", penalty: 14, params };
  if (ratio < 0.35) return { id: "R-D01", category: "D", severity: "warning", penalty: 10, params };
  if (ratio < 0.5) return { id: "R-D01", category: "D", severity: "info", penalty: 8, params };
  return null;
}

export type RuleOutput = { findings: Finding[]; signals: Signals; flags: string[]; stats: Record<string, number>; fit?: FitMode };

export function runRules(input: RuleInput): RuleOutput {
  const { extract, field, cvLanguage, fileType, fileName, fileSize, goal, typos } = input;
  const text = extract.text;
  const p = parse(text);
  const findings: Finding[] = [];
  const add = (id: string, category: Category, severity: Severity, penalty: number, extra?: Partial<Finding>) =>
    findings.push({ id, category, severity, penalty, ...extra });
  const stats: Record<string, number> = { words: p.words, pages: extract.pages };

  // ----- A: format & readability -----
  if (fileType === "pdf" && !extract.hasTextLayer) add("R-A01", "A", "critical", 12);
  const nonEmpty = p.lines.filter((l) => l.trim());
  const spaced = nonEmpty.filter((l) => /\t| {4,}/.test(l.trim())).length;
  if (nonEmpty.length >= 10 && spaced / nonEmpty.length > 0.25) add("R-A02", "A", "warning", 4);
  const skillBars = count(text, /[●○★☆▰▱■□]{3,}|\[[|#=\-\s]{4,}\]/g) + count(text, /\b\d{2,3}\s?%\s*$/gm);
  if (extract.imageCount > 3 || skillBars >= 3) add("R-A03", "A", "warning", 4, { params: { images: extract.imageCount } });
  if (extract.pages >= 4 || p.words < 250) add("R-A04", "A", "warning", 4, { params: { pages: extract.pages, words: p.words } });
  else if (extract.pages === 3) add("R-A04", "A", "info", 4, { params: { pages: extract.pages, words: p.words } });
  if (/�|[ﬀ-ﬆ]/.test(text)) add("R-A06", "A", "warning", 3);
  // A line with contact details that repeats verbatim on a multi-page CV usually sits in a header or footer, which many parsers skip.
  if (extract.pages >= 2) {
    const reach = nonEmpty.map((l) => l.trim()).filter((l) => /@|\+?\d[\d\s().-]{7,}\d/.test(l) && l.length < 120);
    if (reach.some((l, i) => reach.indexOf(l) !== i)) add("R-A05", "A", "info", 1);
  }

  // A file called "CV.pdf" or "resume_final_v3 (2).pdf" tells the reader nothing and looks unfinished.
  if (fileName && fileType !== "text") {
    const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, "").trim();
    const generic = /^(cv|resume|r[eé]sum[eé]|curriculum( vitae)?|document|documento|untitled|new|doc\d*|download)$/i.test(base);
    const versioned = /(\b(final|copy|copia|c[oó]pia|draft|rascunho|novo|new)\b|\bv\d+\b|\(\d+\))/i.test(base);
    if (generic || versioned || base.length > 60) add("R-A07", "A", "info", 1, { advisory: true });
  }
  if (fileSize && fileSize > 2_000_000) add("R-A08", "A", "info", 1, { params: { mb: Math.round(fileSize / 100_000) / 10 } });

  // ----- B: structure -----
  const missing: string[] = [];
  if (p.sections.experience === undefined) missing.push("experience");
  if (p.sections.education === undefined) missing.push("education");
  if (p.sections.skills === undefined) missing.push("skills");
  if (missing.length) add("R-B01", "B", missing.includes("experience") ? "critical" : "warning", 8, { params: { missing: missing.join(", ") } });
  const ranges = parseRanges(p.experienceLines);
  if (ranges.length >= 3) {
    let up = 0;
    let down = 0;
    for (let i = 1; i < ranges.length; i++) {
      if (ranges[i].start > ranges[i - 1].start) up++;
      else if (ranges[i].start < ranges[i - 1].start) down++;
    }
    if (up > down) add("R-B02", "B", "warning", 3);
    const sorted = [...ranges].sort((a, b) => a.start - b.start);
    let gap = 0;
    for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, sorted[i].start - sorted[i - 1].end);
    const fmts = new Set(ranges.map((r) => r.startFmt));
    if (fmts.size >= 3 || (fmts.has("num") && fmts.has("name"))) add("R-B03", "B", "warning", 3, { params: { gapMonths: Math.max(0, gap) } });
  }
  // A range that ends before it starts, or starts well in the future, is a typo a reader will notice.
  if (ranges.some((r) => r.end < r.start || r.start > NOW() + 6)) add("R-B05", "B", "warning", 2);
  // Neutral signals for the reader of the report, never a deduction: very old dates, and a break between roles.
  if (ranges.length >= 2) {
    const oldest = Math.min(...ranges.map((r) => Math.floor(r.start / 12)));
    if (new Date().getFullYear() - oldest >= 20) add("R-B06", "B", "info", 0, { advisory: true, params: { year: oldest } });
    const byStart = [...ranges].sort((a, b) => a.start - b.start);
    let longest = 0;
    for (let i = 1; i < byStart.length; i++) longest = Math.max(longest, byStart[i].start - byStart[i - 1].end);
    if (longest >= 6) add("R-B07", "B", "info", 0, { advisory: true, params: { months: longest } });
  }
  const hasSummary = p.sections.summary !== undefined || hasSummaryParagraph(p.lines);
  if (!hasSummary) add("R-B04", "B", "info", 1);

  // ----- C: contact & privacy -----
  const hasEmail = EMAIL.test(text);
  const hasPhone = text.replace(EMAIL, " ").split("\n").some((line) => {
    const candidate = line.replace(DATE_RANGE, " ").replace(/\b\d{1,2}[/.-]\d{1,2}[/.-](?:19|20)\d{2}\b/g, " ");
    return (candidate.match(new RegExp(PHONE.source, "g")) ?? []).some((match) => { const digits = match.replace(/\D/g, "").length; return digits >= 9 && digits <= 15; });
  });
  if (!hasEmail && !hasPhone) add("R-C01", "C", "critical", 4, { params: { missing: "email, phone" } });
  const photoByImage = extract.firstPageImages.some(({ w, h }) => (w === 0 && h === 0) || (h > 0 && w / h >= 0.6 && w / h <= 1.4 && w >= 80 && w <= 1600)) && extract.firstPageImages.length <= 3 && extract.imageCount >= 1;
  const photoByText = /^(photo|foto|fotografia|picture|bild)\b/im.test(text.split("\n").slice(0, 12).join("\n"));
  if (fileType !== "text" && (photoByImage || photoByText)) add("R-C02", "C", "warning", 3, { regional: true, advisory: true });
  const dob = /\b(date of birth|dob|d\.o\.b|birth ?date|born( on)?|data de nascimento|nascid[oa] em|fecha de nacimiento|nacid[oa] el|n[eé]e? le|geburtsdatum|geboren am|data di nascita|nato il|जन्म\s?तिथि)\b|\b\d{2}\s*(years old|anos|a[nñ]os|ans|jahre)\b|\bage\s*:\s*\d{2}/i;
  if (dob.test(text)) add("R-C03", "C", "warning", 3, { regional: true, advisory: true });
  const personal = /\b(marital status|estado civil|stato civile|familienstand|etat civil|father'?s name|mother'?s name|nome do pai|nome da mae|nombre del padre|nombre de la madre|religion|religiao|nationality|nacionalidade|nacionalidad|caste|children|filhos|hijos|kinder)\s*[:\-–]|\b(married|single|divorced|casad[oa]|solteir[oa]|soltero|soltera|divorciad[oa])\b/;
  if (p.lines.some((l) => l.trim().length <= 60 && personal.test(fold(l)))) add("R-C04", "C", "warning", 3, { regional: true, advisory: true });
  const idNumber =
    /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(text) ||
    /\b(cpf|rg|aadhaar|aadhar|uid|pan|dni|nie|nif|nit|cedula|c[eé]dula|passport|passaporte|pasaporte|ssn|curp|rut)\s*(no\.?|n[ºo°.]|number|numero|n[uú]mero)?\s*[:#]?\s*[A-Z0-9][A-Z0-9 .-]{5,}/i.test(text) ||
    /(aadhaar|aadhar)[\s\S]{0,60}\b\d{4}\s\d{4}\s\d{4}\b/i.test(text) ||
    /\b[XYZ]\d{7}[A-Z]\b|\b\d{8}[A-Z]\b/.test(text);
  const address = /\b(rua|avenida|av\.|travessa|calle|carrer|street|st\.|road|rd\.|lane|boulevard|blvd|stra[sß]e|via)\s+[\p{L}\d .'-]{3,40},?\s*(n[ºo°.]?\s*)?\d{1,5}\b/iu.test(text);
  if (idNumber) add("R-C05", "C", "critical", 4, { regional: true, advisory: true, params: { kind: "id" } });
  else if (address) add("R-C05", "C", "warning", 4, { regional: true, advisory: true, params: { kind: "address" } });
  const needsLink = ["writing_editing", "software_engineering", "data_science_ml", "creative_media"].includes(field);
  if (needsLink && !URLISH.test(text) && extract.urls.length === 0) add("R-C06", "C", "info", 1);
  if (/\b(i hereby declare|declaration\s*:|hereby declare|declaro (que|por este)|declaraci[oó]n|career objective|^objective\b)/im.test(text) || /^\s*declaration\b/im.test(text)) add("R-C07", "C", "warning", 2, { regional: true });

  // ----- D: impact & results -----
  const bullets = p.bullets;
  if (bullets.length >= 3 && ["en", "pt", "es"].includes(cvLanguage)) {
    const evidence = bullets.map(bulletEvidence);
    const withNumber = evidence.filter((b) => b.quantified).length;
    const supported = evidence.filter((b) => b.supported).length;
    const ratio = supported / bullets.length;
    stats.bullets = bullets.length;
    stats.quantifiedPct = Math.round(withNumber / bullets.length * 100);
    stats.supportedPct = Math.round(ratio * 100);
    stats.outcomeBullets = evidence.filter((b) => b.kind === "outcome").length;
    stats.scopeBullets = evidence.filter((b) => b.kind === "scope").length;
    stats.qualitativeBullets = evidence.filter((b) => b.kind === "qualitative").length;
    // Lack of evidence calls for review, not a critical judgement about the person's experience.
    const d01 = impactFinding(supported, bullets.length);
    if (d01) findings.push(d01);
    const weak = bullets.filter((b) => WEAK.test(b)).length / bullets.length;
    if (weak > 0.3) add("R-D02", "D", "warning", 4, { params: { pct: Math.round(weak * 100), without: Math.round(weak * bullets.length), total: bullets.length } });
    const longB = bullets.filter((b) => b.split(/\s+/).length > 40).length;
    if (longB >= 2) add("R-D03", "D", "warning", 3, { params: { n: longB } });
    const firsts = new Map<string, number>();
    for (const b of bullets) {
      const w = fold(b.split(/\s+/)[0] ?? "").replace(/[^a-z]/g, "");
      if (w.length > 2) firsts.set(w, (firsts.get(w) ?? 0) + 1);
    }
    const top = Math.max(0, ...firsts.values());
    if (bullets.length >= 5 && top / bullets.length > 0.4) add("R-D04", "D", "info", 2);
    if (cvLanguage === "en") {
      const verbs = new Map<string, number>();
      for (const b of bullets) for (const w of fold(b).match(/\b[a-z]{4,}ed\b/g) ?? []) verbs.set(w, (verbs.get(w) ?? 0) + 1);
      const [word, n] = [...verbs.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
      if (n >= 4 && bullets.length >= 6) add("R-D06", "D", "info", 1, { params: { word, n } });
    }
    // Consistency of the bullets: punctuation, and whether the verbs mix past and present tense.
    const ends = bullets.filter((b) => /[.!?]$/.test(b.trim())).length / bullets.length;
    if (bullets.length >= 5 && ends >= 0.25 && ends <= 0.75) add("R-D07", "D", "info", 1);
    const tenses = bullets.map(openingTense).filter(Boolean);
    const past = tenses.filter((t) => t === "past").length;
    if (tenses.length >= 6 && Math.min(past, tenses.length - past) / tenses.length >= 0.3) add("R-D08", "D", "info", 0, { advisory: true });
    const resultShare = bullets.filter((b) => opensWithAction(b) && !WEAK.test(b.slice(0, 40))).length / bullets.length;
    if (resultShare < 0.15) add("R-D05", "D", "warning", 3);
  }
  if (p.bullets.length === 0 && p.lines.some((l) => l.split(/\s+/).length > 45)) add("R-D03", "D", "warning", 3, { params: { n: 0 } });

  // ----- E: remote / AI-training fit -----
  const signals: Signals = {
    remote: REMOTE.test(text),
    expert: EXPERT.test(text),
    ai: AI_SIGNS.test(text) && /\b(ai|llms?|rlhf|models?|modelos?|annotation|annotat\w*|labelling|labeling|rubrics?|red[- ]team\w*|prompts?|machine learning|nlp)\b/i.test(text),
    english: false,
    availability: false,
    samples: URLISH.test(text) || extract.urls.length > 0,
  };
  const lines = p.lines;
  signals.english = lines.some((l, i) => ENGLISH_WORD.test(l) && (ENGLISH_LEVEL.test(l) || ENGLISH_LEVEL.test(lines[i + 1] ?? "") || ENGLISH_LEVEL.test(lines[i - 1] ?? ""))) || /\b(ielts|toefl|cambridge|c1|c2)\b/i.test(text);
  signals.availability =
    /\b(\d{1,2}\s*[-–]?\s*\d{0,2}\s*(hours?|hrs?|h|horas|heures|stunden|ore)\s*(\/|per|a|por|par|pro)\s*(week|wk|w|semana|semaine|woche|settimana))\b/i.test(text) ||
    /\b(utc|gmt)\s*[+-]?\d|\b(est|pst|cet|brt|ist|wat|cst|mst)\b|time ?zone|fuso hor|zona horaria|disponibilidad|availability|disponibilidade/i.test(text);
  // The fit-to-goal checks depend on what the person is looking for: AI training asks for AI signals, general remote work does not,
  // and without the wizard answers nothing is assumed.
  const fit: FitMode = !goal ? "none" : goal === "ai_training" || goal === "both" ? "ai" : "general";
  if (fit !== "none") {
    if (!signals.remote) add("R-E01", "E", "info", 3);
    if (!signals.expert) add("R-E02", "E", "info", 4);
    if (fit === "ai" && !signals.ai) add("R-E03", "E", "info", 4);
    if (!signals.english) add("R-E04", "E", cvLanguage === "en" ? "info" : "warning", 4);
    if (!signals.availability) add("R-E05", "E", "info", 3, { advisory: true });
    if (needsLink && !signals.samples) add("R-E06", "E", "info", 2);
  }

  // ----- F: language & clarity -----
  if (cvLanguage !== "en") add("R-F01", "F", "warning", 4, { params: { lang: cvLanguage } });
  const dupWords = count(text, /\b(\p{L}{3,})\s+\1\b/giu);
  const dblSpace = count(text, /\S {2,}\S/g);
  if (dupWords >= 1 || (fileType === "text" && dblSpace >= 5)) add("R-F02", "F", "info", 2, { params: { n: dupWords } });
  if (cvLanguage === "en" && has(text, /\bI (am|have|was|led|managed|worked|built|developed)\b/) && has(text, /\b(he|she) (is|has|was|led|managed|worked)\b/i)) add("R-F03", "F", "info", 2);
  if (count(text, CLICHES) >= 3) add("R-F04", "F", "info", 2);
  if (p.words > 0 && (count(text, FILLER) / p.words) * 100 > 1.5) add("R-F05", "F", "info", 2);

  if (typos) {
    stats.spellChecked = 1;
    if (typos.count > 0) add("R-F06", "F", "info", 0, { advisory: true, params: { words: typos.words.join(", "), n: typos.count } });
  }

  const flags: string[] = [...extract.flags];
  if (/ignore (all )?(the )?(previous|above|prior)|disregard (all )?(previous|prior)|system prompt|you are now|forward .{0,40}email|reenvia|envia (um|este) email|ignora as instru|ignora las instruc/i.test(text)) flags.push("injection_suspected");
  return { findings, signals, flags, stats, fit };
}
