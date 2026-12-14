import { CV_DOC_LOCALES, CV_SECTION_LABELS, isCvDocLocale, type CvDocLocale, type CvSectionLabels } from "./cv-options";
export { CV_DOC_LOCALES, CV_SECTION_LABELS, isCvDocLocale, type CvDocLocale, type CvSectionLabels };
import { MARKER_RE } from "./validate";
import { MAX_FILL_CHARS, type CvAnalysisResultT, type CvFills } from "./schema";

export type CvDoc = CvAnalysisResultT["improvedCv"];
export type Contact = NonNullable<CvFills["contact"]>;

/** One line of plain text: no control characters, no markup, no links, bounded length. This is all a user answer can be. */
export function cleanFill(v: unknown, max = MAX_FILL_CHARS) {
  return String(v ?? "")
    .replace(/[\u0000-\u001F\u007F<>]/g, " ")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** A phrase that needed a number or fact ends in a word that cannot end a sentence once the marker is gone ("..., reaching."). */
const DANGLING_END = /(?:,?\s+(?:and|or|by|of|to|with|for|in|from|at|than|over|per|reaching|achieving|totaling|totalling|including|using|across|around|about|resulting in|up to))+$/i;

const tidy = (s: string) => {
  const cleaned = s
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:)])/g, "$1")
    .replace(/([,;:])\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
  const end = /[.;:]$/.exec(cleaned)?.[0] ?? "";
  const core = cleaned.slice(0, cleaned.length - end.length).replace(DANGLING_END, "").replace(/[\s,;:\u2013\u2014-]+$/g, "");
  return core ? core + end : "";
};

function mapDoc(doc: CvDoc, fn: (s: string) => string): CvDoc {
  return {
    headline: fn(doc.headline),
    summary: fn(doc.summary),
    experience: doc.experience.map((e) => ({ ...e, bullets: e.bullets.map(fn).filter(Boolean) })),
    education: doc.education,
    skills: doc.skills.map(fn).filter(Boolean),
    languages: doc.languages,
    certifications: doc.certifications.map(fn).filter(Boolean),
    links: doc.links,
  };
}

/** Puts the user's answers into the markers. With `removeUnfilled`, leftover markers are cut out together with the dangling punctuation. */
export function applyFills(doc: CvDoc, fills: CvFills | null | undefined) {
  const answers = fills?.markers ?? {};
  const unfilled = new Set<string>();
  const out = mapDoc(doc, (s) => {
    let removed = false;
    const replaced = s.replace(MARKER_RE, (m) => {
      const a = cleanFill(answers[m]);
      if (a) return a;
      if (fills?.removeUnfilled) {
        removed = true;
        return "";
      }
      unfilled.add(m);
      return m;
    });
    return removed ? tidy(replaced) : replaced;
  });
  return { doc: out, unfilled: [...unfilled] };
}

/** Labels for a document locale; anything unknown falls back to English (the CV Review default). */
export const cvSectionLabels = (locale: string | null | undefined): CvSectionLabels => CV_SECTION_LABELS[isCvDocLocale(locale) ? locale : "en"];

export function docToText(doc: CvDoc, contact: Contact = {}, order?: string[], labels: CvSectionLabels = CV_SECTION_LABELS.en) {
  const L = (k: Exclude<keyof CvSectionLabels, "contact">) => labels[k].toUpperCase();
  const lines: string[] = [];
  if (contact.name) lines.push(contact.name);
  const reach = [contact.email, contact.phone, contact.location].filter(Boolean).join(" | ");
  if (reach) lines.push(reach);
  if (lines.length) lines.push("");
  if (doc.headline) lines.push(doc.headline, "");
  const sections: Record<string, () => void> = {
    summary: () => {
      if (doc.summary) lines.push(L("summary"), doc.summary, "");
    },
    experience: () => {
      if (!doc.experience.length) return;
      lines.push(L("experience"));
      for (const e of doc.experience) {
        lines.push(`${e.title} - ${e.company}${e.location ? `, ${e.location}` : ""} (${e.start} - ${e.end})`);
        for (const b of e.bullets) lines.push(`- ${b}`);
        lines.push("");
      }
    },
    education: () => {
      if (!doc.education.length) return;
      lines.push(L("education"));
      for (const e of doc.education) lines.push(`${e.degree}, ${e.institution}${e.year ? ` (${e.year})` : ""}`);
      lines.push("");
    },
    skills: () => {
      if (doc.skills.length) lines.push(L("skills"), doc.skills.join(", "), "");
    },
    languages: () => {
      if (doc.languages.length) lines.push(L("languages"), doc.languages.map((l) => `${l.language} (${l.level})`).join(", "), "");
    },
    certifications: () => {
      if (doc.certifications.length) lines.push(L("certifications"), ...doc.certifications.map((c) => `- ${c}`), "");
    },
    links: () => {
      if (doc.links.length) lines.push(L("links"), ...doc.links, "");
    },
  };
  const first = (order ?? []).filter((k, i, a) => k in sections && a.indexOf(k) === i);
  for (const k of [...first, ...Object.keys(sections).filter((k) => !first.includes(k))]) sections[k]();
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function cleanContact(raw: unknown): Contact {
  const c = (raw ?? {}) as Record<string, unknown>;
  const email = cleanFill(c.email, 120);
  return {
    name: cleanFill(c.name, 80) || undefined,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : undefined,
    phone: cleanFill(c.phone, 30).replace(/[^\d+()\s.-]/g, "") || undefined,
    location: cleanFill(c.location, 80) || undefined,
  };
}

/**
 * The contact block a CV version prints (CV Studio, 2026-12-14): its own when it has one (an empty object = the person
 * removed everything), else the account's name and e-mail, as before.
 */
export function versionContact(own: unknown, account: { name?: string | null; email?: string | null }): Contact {
  if (own && typeof own === "object") return cleanContact(own);
  return { name: account.name || undefined, email: account.email || undefined };
}
