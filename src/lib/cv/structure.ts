import { BULLET, DATE_RANGE, fold, isHeader, isTitleLike } from "./rules";
import { contactFromText, profileLinks } from "./contact";
import { isLegalForm, looksLikeOrg, looksLikePlace, looksLikeTitle } from "./role-words";

export type StructRole = { title: string; company: string; start: string; end: string; bullets: string[] };
export type StructEdu = { degree: string; institution: string; year: string };
export type StructContact = { email: string; phone: string; location: string; links: string[] };
export type CvStructure = {
  name: string;
  contact: StructContact;
  headline: string;
  summary: string;
  experience: StructRole[];
  education: StructEdu[];
  skills: string[];
  languages: string[];
  /** How sure the reading is: the confirmation screen asks for more care when it is low. */
  confidence: "high" | "medium" | "low";
};

const OTHER_HEADER = /^((core |key |main |personal |career |selected |other |additional |professional |relevant |side )?(projects?|projetos|proyectos|projets|strengths|highlights|achievements|accomplishments|certifications?|certificates?|certificacoes|certificaciones|licenses?( and certifications)?|interests|hobbies|references|publications|volunteer(?:ing)?|voluntariado|awards|honors|premios|courses?|cursos|training|formacao complementar|formacion complementaria|conquistas|logros|interesses|intereses|languages?|linguas|idiomas|langues|sprachen|lingue)( .*)?)$/;
const DEGREE = /\b(bsc|b\.sc|msc|m\.sc|ba|ma|mba|phd|ph\.d|b\.?tech|m\.?tech|b\.?com|bachelor|master|licenciatura|licenciado|mestrado|doutoramento|degree|diploma|bacharelato|grado|graduado|m[aá]ster|doctorado|engenharia|engineering|certificate|p[oó]s[- ]gradua[cç][aã]o|postgraduate|post-graduate|posgrado|ctesp|curso profissional|curso t[eé]cnico|ciclo formativo|fp grado|high school|secondary school|ensino secund[aá]rio|escola secund[aá]ria|bachillerato|eso|a-levels?|gcse|ged|\d{1,2}\.?\s*[ºo°]\s*ano)\b/i;
const SPLIT = /\s+[|·•—–]\s+|\s+-\s+|,\s+(?=[\p{Lu}])|\s+at\s+|\s+@\s+/u;

/** An all-capitals short line ("CORE STRENGTHS", "PROFESSIONAL EXPERIENCE"): a section name, whatever the words. */
const SECTION_LIKE = /^(?=.*\p{Lu}{3})[\p{Lu}\d &/\-–:]{4,40}$/u;

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s\-–—•·*|,;:]+|[\s\-–—•·*|,;:]+$/g, "").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function sectionsOf(lines: string[]) {
  const out: { key: string; start: number; end: number }[] = [];
  lines.forEach((l, i) => {
    const folded = fold(l.trim()).replace(/[:\-–—_•·*#|]+/g, " ").replace(/\s+/g, " ").trim();
    const caps = l.trim() === l.trim().toUpperCase() && /\p{Lu}{3}/u.test(l);
    const labelled = /:\s*\S/.test(l) || (words(l) > 6 && !caps); // "Languages: Go, Java" is a skills line, not a header
    const key = isHeader(l) ?? (!labelled && OTHER_HEADER.test(folded) ? folded.replace(/[^a-z]/g, "") : SECTION_LIKE.test(l.trim()) && words(l) <= 4 && i > 1 ? "other" : null);
    if (key) out.push({ key, start: i, end: lines.length });
  });
  out.forEach((s, i) => (s.end = out[i + 1]?.start ?? lines.length));
  return out;
}

/** A line with a date range, on its own or at the end of a role line, anchors one role. */
function roleAnchors(lines: string[]) {
  const a: number[] = [];
  lines.forEach((l, i) => {
    if (BULLET.test(l)) return;
    if (DATE_RANGE.test(l) && words(l.replace(DATE_RANGE, " ")) <= 14) a.push(i);
  });
  return a;
}

/** Separators between the parts of a role head: dashes, bars, dots, "at"/"en"/"em"/"chez"/"@" before a capitalised name. */
const STRONG = /\s+[|·•—–]\s+|\s+-\s+|\s+(?:at|en|em|na|no|chez|bei|presso|@)\s+(?=[\p{Lu}\d])/u;
type Kind = "title" | "org" | "place" | "other";
type Part = { text: string; kind: Kind };

/** One comma-free or comma-joined piece of a role head, classified. */
function kindOf(t: string): Kind {
  if (looksLikePlace(t)) return "place";
  if (looksLikeOrg(t)) return "org";
  if (looksLikeTitle(t)) return "title";
  return "other";
}

/**
 * The parts of one head line: split on the strong separators, then on commas only where the pieces are of a different
 * kind ("Advogada Associada Sénior, Sociedade X" splits; "Product Designer, Design Lead & Product Manager" and
 * "Acme, Lda." stay whole). A short trailing piece after a company is its city ("Hospital de São João, Porto").
 */
function partsOf(line: string): Part[] {
  const out: Part[] = [];
  for (const seg of line.split(STRONG).map(clean).filter(Boolean)) {
    const commas = seg.split(/,\s+/).map(clean).filter(Boolean);
    const pieces: Part[] = [];
    for (const c of commas) {
      const prev = pieces[pieces.length - 1];
      if (prev && isLegalForm(c)) {
        prev.text = `${prev.text}, ${c}`;
        prev.kind = "org";
        continue;
      }
      const kind = kindOf(c);
      if (prev && prev.kind !== "title" && kind === "other" && words(c) <= 2) pieces.push({ text: c, kind: "place" });
      else if (prev && prev.kind === kind && kind !== "place") prev.text = `${prev.text}, ${c}`;
      else pieces.push({ text: c, kind });
    }
    // A segment whose comma pieces are all "other" stays one piece ("Smith, Jones & Co" is rare; "Paymentsco, Bangalore" is common).
    out.push(...pieces);
  }
  return out.filter((p) => !/^\(?\d{4}\)?$/.test(p.text) && !/^\(\s*\)$/.test(p.text));
}

/**
 * Title and company from the parts around a role's date line, for any kind of work:
 * - a part that names a job is the title, a part that names an organisation (or the remaining name) is the company;
 * - "Title — Specialty — Company": with the title first, the company is the last part and the middle ones stay in the title;
 * - "Company — Title" / "Company | City" over "Title, dates": with the title later, the company is the first part;
 * - places and work modes ("Porto", "Remote", "Portugal") are dropped.
 */
function titleAndCompany(parts: Part[]): { title: string; company: string } {
  const named = parts.filter((p) => p.kind !== "place");
  if (!named.length) return { title: "", company: "" };
  const ti = named.findIndex((p) => p.kind === "title");
  if (ti < 0) {
    const org = named.find((p) => p.kind === "org");
    if (org) return { title: named.find((p) => p !== org)?.text ?? "", company: org.text };
    return { title: named[0].text, company: named[1]?.text ?? "" };
  }
  const titles = named.filter((p) => p.kind === "title");
  const rest = named.filter((p) => p.kind !== "title");
  const org = rest.find((p) => p.kind === "org");
  if (org) return { title: titles.map((p) => p.text).join(", "), company: org.text };
  if (!rest.length) return { title: titles.map((p) => p.text).join(", "), company: "" };
  if (ti === 0 && rest.length > 1) {
    // "Title — Specialty — Company"
    const company = rest[rest.length - 1];
    const extra = rest.slice(0, -1).map((p) => p.text);
    return { title: [titles.map((p) => p.text).join(", "), ...extra].join(" — "), company: company.text };
  }
  return { title: titles.map((p) => p.text).join(", "), company: (ti === 0 ? rest[rest.length - 1] : rest[0]).text };
}

/** A short line next to a date line that can hold the title or the company (not a bullet, a sentence, a label or a header). */
const headish = (raw: string | undefined) => {
  const t = raw?.trim() ?? "";
  return !!t && !BULLET.test(raw!) && words(t) <= 9 && !/[.!?;]$/.test(t) && !/^[\p{L} ]{2,25}:\s/u.test(t) && !isHeader(t) && !DATE_RANGE.test(t);
};

function parseExperience(lines: string[]): StructRole[] {
  const anchors = roleAnchors(lines);
  // the lines just above a date line (up to two, no blank between) hold the title and the company
  const ctxStart = (anchor: number, floor: number) => {
    let s = anchor;
    let taken = 0;
    const rest = clean(lines[anchor].replace(DATE_RANGE, " ").replace(/\(\s*\)/g, " "));
    if (rest.length > 3) taken = 1;
    while (s - 1 >= floor && taken < 2) {
      const p = lines[s - 1].trim();
      if (!p || BULLET.test(lines[s - 1]) || words(p) > 12 || /[.!?]$/.test(p) || isHeader(p)) break;
      s--;
      taken++;
    }
    return s;
  };
  const starts = anchors.map((a, i) => ctxStart(a, i === 0 ? 0 : anchors[i - 1] + 1));
  return anchors.map((a, i) => {
    const m = lines[a].match(DATE_RANGE)!;
    const end = i + 1 < anchors.length ? starts[i + 1] : lines.length;
    const above = lines.slice(starts[i], a).map(clean).filter(Boolean);
    const onLine = clean(lines[a].replace(DATE_RANGE, " ").replace(/\(\s*\)/g, " "));
    let parts = [...above, onLine].filter(Boolean).flatMap(partsOf);
    let { title, company } = titleAndCompany(parts);
    // The title or the company can sit on the line(s) after the dates ("Title   2020 – Present" / "Company, City").
    let body = a + 1;
    while ((!title || !company || !looksLikeTitle(title)) && body < end && body < a + 3 && headish(lines[body])) {
      const next = partsOf(clean(lines[body]));
      if (!next.length) break;
      const merged = titleAndCompany([...parts, ...next]);
      if (merged.title === title && merged.company === company) break;
      parts = [...parts, ...next];
      ({ title, company } = merged);
      body++;
    }
    const bullets: string[] = [];
    let open = false;
    for (const raw of lines.slice(body, end)) {
      const t = raw.trim();
      if (!t) {
        open = false;
        continue;
      }
      if (BULLET.test(raw)) {
        bullets.push(clean(raw.replace(BULLET, "")));
        open = true;
      } else if (open && bullets.length && (/^[\p{Ll}(%]/u.test(t) || !/[.!?]$/.test(bullets[bullets.length - 1]))) bullets[bullets.length - 1] += ` ${t}`;
      else if (words(t) >= 8 && !isTitleLike(t)) {
        // "Funciones: preparación de pedidos…" / "Tarefas: …": a label before the duties is not part of them.
        bullets.push(clean(t.replace(/^[\p{L} ]{2,25}:\s+/u, "")));
        open = true;
      }
    }
    return { title, company, start: clean(m[1]), end: clean(m[2]), bullets: bullets.filter((b) => words(b) >= 3) };
  });
}

function parseEducation(lines: string[]): StructEdu[] {
  return lines
    .map((l) => clean(l))
    .filter((l) => l && !BULLET.test(l) && (DEGREE.test(l) || /(19|20)\d{2}/.test(l)))
    .map((l) => {
      const year = l.match(/(?:19|20)\d{2}(?:\s*[-–]\s*(?:(?:19|20)\d{2}|present|atual|actual))?/i)?.[0] ?? "";
      const parts = clean(l.replace(year, " ")).split(SPLIT).map(clean).filter(Boolean);
      const degree = parts.find((p) => DEGREE.test(p)) ?? parts[0] ?? "";
      const institution = parts.find((p) => p !== degree) ?? "";
      return { degree, institution, year: clean(year) };
    })
    .filter((e) => e.degree);
}

/**
 * Personal-data lines of a CV header (Europass and similar: "Nationality: …", "Phone number: …", "Address: …"): never a summary.
 * 2026-12-17, a tester's Europass CV showed its contact block as "your CV in one line".
 */
const PERSONAL = /\b(nationality|phone( number)?|telephone|mobile|e-?mail( address)?|address|date of birth|birth ?date|gender|sex|place of birth|nacionalidade|telefone|telem[oó]vel|morada|endere[cç]o|data de nascimento|naturalidade|g[eé]nero|estado civil|nacionalidad|tel[eé]fono|direcci[oó]n|fecha de nacimiento|nationalit[eé]|t[eé]l[eé]phone|adresse|date de naissance|staatsangeh[oö]rigkeit|telefon|anschrift|geburtsdatum|nazionalit[aà]|telefono|indirizzo|data di nascita)\s*:/i;
const PHONE_LIKE = /(\+\d|\(\+?\d+\))[\d\s().-]{6,}|\d[\d\s.-]{8,}\d/;

const SEP = /[,;|•·]/;
/** "Design: Product Design, UX…" / "Tools - Figma": a group name before a list is not a skill. */
const CATEGORY = /^[\p{L}&/ ]{2,40}:\s+/u;

/**
 * Items of a list section (skills, languages). A line that wraps in the middle of an item is joined back ("Requirements" +
 * "Gathering" → "Requirements Gathering"); group names ("Languages:", "Design:") are dropped; one item per line when the
 * section has no separators.
 */
function list(lines: string[], keepLabels = false): string[] {
  const rows = lines.map((l) => l.replace(BULLET, "").trim()).filter(Boolean);
  const separated = rows.some((r) => SEP.test(r));
  const chunks: string[] = [];
  for (const r of rows) {
    const row = keepLabels ? r : r.replace(CATEGORY, "");
    const prev = chunks[chunks.length - 1];
    const startsGroup = CATEGORY.test(r);
    if (separated && prev !== undefined && !startsGroup && !/[,;|•·]\s*$/.test(prev) && !SEP.test(r.split(SEP)[0] ?? "") && /^[\p{L}]/u.test(row)) chunks[chunks.length - 1] = `${prev} ${row}`;
    else chunks.push(row);
  }
  const items = (separated ? chunks.join(", ").split(SEP) : chunks).map(clean).map((x) => (keepLabels ? x : x.replace(CATEGORY, "")));
  return [...new Set(items.filter((x) => x.length >= 2 && x.length <= 60 && words(x) <= 6))].slice(0, 60);
}

/**
 * Reads a CV into roles, education and skills by rules, to be confirmed by the person. It never invents: an unclear field stays empty.
 * The confidence says how much to trust the reading; the confirmation screen shows everything it found.
 */
export function parseCvStructure(text: string): CvStructure {
  const lines = text.split("\n").map((l) => l.trimEnd());
  const secs = sectionsOf(lines);
  const sec = (k: string) => secs.find((s) => s.key === k);
  const body = (s?: { start: number; end: number }) => (s ? lines.slice(s.start + 1, s.end) : []);

  const first = lines.map((l) => l.trim()).filter(Boolean);
  const name = first[0] && words(first[0]) <= 5 && !/[@\d]/.test(first[0]) && !isHeader(first[0]) ? clean(first[0]) : "";
  // The headline can wrap onto a third line ("… & AI-" + "Augmented Workflows", "… Guideline" + "Writing").
  let headRaw = first[1] && first[1] !== first[0] ? first[1] : "";
  const used = new Set<string>(headRaw ? [headRaw] : []);
  const third = first[2] ?? "";
  if (headRaw && third && !/[@:\d]|https?:|\.\w{2,}\//.test(third) && !isHeader(third) && !SECTION_LIKE.test(third) && (/[-–]$/.test(headRaw) || (words(third) <= 3 && /^\p{Lu}/u.test(third) && !/[.!?]$/.test(headRaw) && /[·|—,&]/.test(headRaw)))) {
    headRaw = /[-–]$/.test(headRaw) ? `${headRaw}${third}` : `${headRaw} ${third}`;
    used.add(third);
  }
  const headline = headRaw && words(headRaw) <= (/[·|—]/.test(headRaw) ? 24 : 14) && !/@|https?:|\d{5,}/.test(headRaw) && !isHeader(headRaw) && !/[.!?]$/.test(headRaw) ? clean(headRaw) : "";
  if (!headline) used.clear();

  const summaryLines = body(sec("summary")).filter((l) => l.trim());
  let summary = clean(summaryLines.join(" "));
  if (!summary) {
    // an unheaded paragraph before the first section (any section, also "Core strengths"), never the bullets of one
    const upto = secs[0]?.start ?? Math.min(lines.length, 30);
    const prose: string[] = [];
    for (const raw of lines.slice(0, upto)) {
      const l = raw.trim();
      if (BULLET.test(raw)) break;
      if (!l || used.has(l) || l === name || words(l) < 4 || /@|\||https?:\/\/|·/.test(l) || PERSONAL.test(l) || PHONE_LIKE.test(l)) continue;
      prose.push(l);
    }
    const joined = clean(prose.join(" "));
    summary = prose.length >= 2 || (prose[0] && (words(prose[0]) >= 20 || (words(prose[0]) >= 10 && /[.!?]$/.test(prose[0])))) ? joined : "";
  }

  const expLines = sec("experience") ? body(sec("experience")) : lines.slice(secs[0]?.start ?? 0);
  const experience = parseExperience(expLines);
  const education = parseEducation(body(sec("education")));
  const skills = list(body(sec("skills")));
  const languages = list(body(secs.find((s) => /^(languages?|linguas|idiomas|langues|sprachen|lingue)$/.test(s.key))), true);

  const complete = experience.filter((r) => r.title && r.start && r.bullets.length > 0).length;
  const confidence: CvStructure["confidence"] = experience.length === 0 ? "low" : complete === experience.length && experience.every((r) => r.company) ? "high" : complete >= experience.length / 2 ? "medium" : "low";
  const header = lines.slice(0, 15).join("\n");
  const contact: StructContact = {
    email: header.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "",
    phone: contactFromText(text).phone ?? "",
    location: "",
    links: profileLinks(text),
  };
  return { name, contact, headline, summary, experience, education, skills, languages, confidence };
}
