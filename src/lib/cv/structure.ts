import { BULLET, DATE_RANGE, fold, isHeader, isTitleLike } from "./rules";
import { contactFromText, profileLinks } from "./contact";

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

const OTHER_HEADER = /^((selected |key |main |personal )?projects?( .*)?|projetos( .*)?|proyectos( .*)?|languages?|linguas|idiomas|certifications?|certificates?|certificacoes|certificaciones|interests|references|publications|volunteer(?:ing)?|awards|courses?|proyectos|projetos)$/;
const DEGREE = /\b(bsc|b\.sc|msc|m\.sc|ba|ma|mba|phd|ph\.d|bachelor|master|licenciatura|mestrado|doutoramento|degree|diploma|bacharelato|grado|m[aá]ster|doctorado|engenharia|engineering|certificate)\b/i;
const SPLIT = /\s+[|·•—–]\s+|\s+-\s+|,\s+(?=[\p{Lu}])|\s+at\s+|\s+@\s+/u;

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s\-–—•·*|,;:]+|[\s\-–—•·*|,;:]+$/g, "").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function sectionsOf(lines: string[]) {
  const out: { key: string; start: number; end: number }[] = [];
  lines.forEach((l, i) => {
    const folded = fold(l.trim()).replace(/[:\-–—_•·*#|]+/g, " ").replace(/\s+/g, " ").trim();
    const key = isHeader(l) ?? (OTHER_HEADER.test(folded) ? folded.replace(/[^a-z]/g, "") : null);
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

function parseExperience(lines: string[]): StructRole[] {
  const anchors = roleAnchors(lines);
  // the lines just above a date line (up to two, no blank between) hold the title and the company
  const ctxStart = (anchor: number, floor: number) => {
    let s = anchor;
    let taken = 0;
    const rest = clean(lines[anchor].replace(DATE_RANGE, " "));
    if (rest.length > 3) taken = 1;
    while (s - 1 >= floor && taken < 2) {
      const p = lines[s - 1].trim();
      if (!p || BULLET.test(lines[s - 1]) || words(p) > 12 || /[.!?]$/.test(p)) break;
      s--;
      taken++;
    }
    return s;
  };
  const starts = anchors.map((a, i) => ctxStart(a, i === 0 ? 0 : anchors[i - 1] + 1));
  return anchors.map((a, i) => {
    const m = lines[a].match(DATE_RANGE)!;
    const head = [...lines.slice(starts[i], a), lines[a].replace(DATE_RANGE, " ")].map(clean).filter(Boolean);
    const tokens = head.flatMap((h) => h.split(SPLIT)).map(clean).filter((t) => t && !/^\(?\d{4}\)?$/.test(t));
    const end = i + 1 < anchors.length ? starts[i + 1] : lines.length;
    const bullets: string[] = [];
    let open = false;
    for (const raw of lines.slice(a + 1, end)) {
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
        bullets.push(clean(t));
        open = true;
      }
    }
    return { title: tokens[0] ?? "", company: tokens[1] ?? "", start: clean(m[1]), end: clean(m[2]), bullets: bullets.filter((b) => words(b) >= 3) };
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

const list = (lines: string[]) =>
  [...new Set(lines.join(", ").split(/[,;|•·\n]/).map(clean).filter((s) => s.length >= 2 && s.length <= 50 && words(s) <= 6))].slice(0, 40);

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
  const headline = first[1] && first[1] !== first[0] && words(first[1]) <= 14 && !/@|https?:|\d{5,}/.test(first[1]) && !isHeader(first[1]) && !/[.!?]$/.test(first[1]) ? clean(first[1]) : "";

  const summaryLines = body(sec("summary")).filter((l) => l.trim());
  let summary = clean(summaryLines.join(" "));
  if (!summary) {
    // an unheaded paragraph before the first section
    const upto = secs[0]?.start ?? Math.min(lines.length, 30);
    const prose = lines.slice(0, upto).map((l) => l.trim()).filter((l) => l && words(l) >= 4 && !/@|\||https?:\/\/|·/.test(l) && !BULLET.test(l));
    summary = prose.length >= 2 || (prose[0] && words(prose[0]) >= 20) ? clean(prose.filter((l) => l !== name && l !== headline).join(" ")) : "";
  }

  const expLines = sec("experience") ? body(sec("experience")) : lines.slice(secs[0]?.start ?? 0);
  const experience = parseExperience(expLines);
  const education = parseEducation(body(sec("education")));
  const skills = list(body(sec("skills")));
  const languages = list(body(secs.find((s) => /^(languages?|linguas|idiomas)$/.test(s.key))));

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
