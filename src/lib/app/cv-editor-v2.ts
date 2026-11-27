import { CV_DOC_LIMITS as L } from "@/lib/cv/cv-limits";
import { CV_TEMPLATES, normalizeOrder, type CvSectionKey, type CvSectionLabels, type CvTemplate } from "@/lib/cv/cv-options";
import type { CvDoc } from "@/lib/cv/render";
import type { CvEditorInput } from "@/lib/app/cv-rows";

/**
 * v2 CV editor (APP-532 D): the pure part — editor state, steps, validation with the shared limits (CV_DOC_LIMITS, the
 * same numbers the server schema uses) and the preview blocks. Wording, the order of roles, points, skills and sections,
 * and the model can change; employers, titles, dates, schools, languages and certificates cannot (server: sameFacts).
 */

type Role = CvDoc["experience"][number];
/** A list item with a stable key (not its index), so reordering keeps React state and focus with the item (QA I1). */
export type Keyed = { key: string; text: string };
export type EditorRole = Omit<Role, "bullets"> & { key: string; bullets: Keyed[] };
export type CvEditorState = {
  label: string;
  headline: string;
  summary: string;
  roles: EditorRole[];
  skills: Keyed[];
  order: CvSectionKey[];
  template: CvTemplate;
};

export type CvEditorSource = { label: string; doc: CvDoc; template: string; sectionOrder: unknown };

let seq = 0;
/** A new stable key for a list item. */
export const newKey = () => `k${++seq}`;
const keyed = (text: string): Keyed => ({ key: newKey(), text });

export function editorStateFrom(v: CvEditorSource, initial?: CvEditorInput | null): CvEditorState {
  const doc = initial?.doc ?? v.doc;
  return {
    label: initial?.label ?? v.label,
    headline: doc.headline,
    summary: doc.summary,
    roles: doc.experience.map((e) => ({ ...e, key: newKey(), bullets: e.bullets.map(keyed) })),
    skills: doc.skills.map(keyed),
    order: initial?.sectionOrder ?? normalizeOrder(v.sectionOrder),
    template: initial?.template ?? ((CV_TEMPLATES as readonly string[]).includes(v.template) ? (v.template as CvTemplate) : "classic"),
  };
}

/** The input `updateVersion` gets: trimmed text, empty points and skills dropped (no silent cutting: validation first). */
export function editorInput(s: CvEditorState, base: CvDoc): CvEditorInput {
  return {
    label: s.label.trim(),
    template: s.template,
    sectionOrder: s.order,
    doc: {
      ...base,
      headline: s.headline.trim(),
      summary: s.summary.trim(),
      experience: s.roles.map((r) => {
        const { key, ...role } = r;
        void key; // UI-only stable key, not part of the document
        return { ...role, bullets: r.bullets.map((b) => b.text.trim()).filter(Boolean) };
      }),
      skills: s.skills.map((x) => x.text.trim()).filter(Boolean),
    },
  };
}

export const moveItem = <T,>(a: readonly T[], i: number, d: -1 | 1): T[] => {
  const j = i + d;
  if (j < 0 || j >= a.length) return [...a];
  const b = [...a];
  [b[i], b[j]] = [b[j]!, b[i]!];
  return b;
};

export type CvStep = { kind: "intro" } | { kind: "role"; i: number } | { kind: "facts" } | { kind: "skills" } | { kind: "layout" } | { kind: "review" };
export const editorSteps = (roleCount: number): CvStep[] => [
  { kind: "intro" },
  ...Array.from({ length: roleCount }, (_, i) => ({ kind: "role" as const, i })),
  { kind: "facts" },
  { kind: "skills" },
  { kind: "layout" },
  { kind: "review" },
];

/** Field id → message key. Ids match the inputs in the editor (`cv-label`, `cv-role-0-b-2`, …) so focus can go there. */
export type CvEditorError = { key: "required" | "tooLong" | "tooMany" | "duplicate"; n?: number };
export type CvEditorErrors = Record<string, CvEditorError>;

export function validateCvEditor(s: CvEditorState): CvEditorErrors {
  const e: CvEditorErrors = {};
  if (!s.label.trim()) e["cv-label"] = { key: "required" };
  else if (s.label.trim().length > L.label) e["cv-label"] = { key: "tooLong", n: L.label };
  if (s.headline.trim().length > L.headline) e["cv-headline"] = { key: "tooLong", n: L.headline };
  if (s.summary.trim().length > L.summary) e["cv-summary"] = { key: "tooLong", n: L.summary };
  s.roles.forEach((r, i) => {
    const kept = r.bullets.filter((b) => b.text.trim());
    if (kept.length > L.bullets) e[`cv-role-${i}-bullets`] = { key: "tooMany", n: L.bullets };
    r.bullets.forEach((b, k) => {
      if (b.text.trim().length > L.bulletLength) e[`cv-role-${i}-b-${k}`] = { key: "tooLong", n: L.bulletLength };
    });
  });
  const skills = s.skills.map((x) => x.text.trim()).filter(Boolean);
  if (skills.length > L.skills) e["cv-skills"] = { key: "tooMany", n: L.skills };
  s.skills.forEach((x, k) => {
    if (x.text.trim().length > L.skillLength) e[`cv-skill-${k}`] = { key: "tooLong", n: L.skillLength };
  });
  return e;
}

/** Short text of an item for button names ("Descer: Liderei a migração…"). */
export const itemName = (text: string, max = 40) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** The step that holds a field id (to jump there when saving finds an error). */
export function stepOfField(id: string, steps: CvStep[]): number {
  const role = /^cv-role-(\d+)-/.exec(id);
  const want: CvStep["kind"] = role ? "role" : id.startsWith("cv-skill") ? "skills" : "intro";
  const at = steps.findIndex((s) => s.kind === want && (want !== "role" || (s.kind === "role" && s.i === Number(role![1]))));
  return at < 0 ? 0 : at;
}

/** Can a new skill be added (not empty, not a repeat, under the limit)? Returns the reason it can't, or null. */
export function skillBlock(skills: readonly (string | Keyed)[], raw: string): CvEditorError | "empty" | null {
  const s = raw.trim();
  const list = skills.map((x) => (typeof x === "string" ? x : x.text).trim()).filter(Boolean);
  if (!s) return "empty";
  if (s.length > L.skillLength) return { key: "tooLong", n: L.skillLength };
  if (list.length >= L.skills) return { key: "tooMany", n: L.skills };
  if (list.some((x) => x.toLowerCase() === s.toLowerCase())) return { key: "duplicate" };
  return null;
}

/**
 * The preview, block by block, in the version's own language and section order. The same strings the text export
 * (`docToText`) and the PDF builder put on the page, so the preview never says something the file doesn't
 * (`previewText` must equal `docToText` without contact details: cv-editor-v2.test.ts).
 */
export type PreviewBlock =
  | { key: "summary"; heading: string; text: string }
  | { key: "experience"; heading: string; roles: { title: string; company: string; location?: string; dates: string; bullets: string[] }[] }
  | { key: "education"; heading: string; lines: string[] }
  | { key: "skills" | "languages"; heading: string; text: string }
  | { key: "certifications"; heading: string; items: string[] }
  | { key: "links"; heading: string; lines: string[] };

export function previewBlocks(doc: CvDoc, order: readonly string[], labels: CvSectionLabels): PreviewBlock[] {
  const make: Record<CvSectionKey, () => PreviewBlock | null> = {
    summary: () => (doc.summary ? { key: "summary", heading: labels.summary, text: doc.summary } : null),
    experience: () =>
      doc.experience.length
        ? { key: "experience", heading: labels.experience, roles: doc.experience.map((e) => ({ title: e.title, company: e.company, location: e.location, dates: `${e.start} - ${e.end}`, bullets: e.bullets })) }
        : null,
    education: () => (doc.education.length ? { key: "education", heading: labels.education, lines: doc.education.map((e) => `${e.degree}, ${e.institution}${e.year ? ` (${e.year})` : ""}`) } : null),
    skills: () => (doc.skills.length ? { key: "skills", heading: labels.skills, text: doc.skills.join(", ") } : null),
    languages: () => (doc.languages.length ? { key: "languages", heading: labels.languages, text: doc.languages.map((l) => `${l.language} (${l.level})`).join(", ") } : null),
    certifications: () => (doc.certifications.length ? { key: "certifications", heading: labels.certifications, items: doc.certifications } : null),
    links: () => (doc.links.length ? { key: "links", heading: labels.links, lines: doc.links } : null),
  };
  const keys = Object.keys(make) as CvSectionKey[];
  const first = order.filter((k, i, a): k is CvSectionKey => k in make && a.indexOf(k) === i);
  return [...first, ...keys.filter((k) => !first.includes(k))].map((k) => make[k]()).filter((b): b is PreviewBlock => b !== null);
}

/** The preview as plain text, in the text export's format (for the parity test). */
export function previewText(headline: string, blocks: PreviewBlock[]): string {
  const lines: string[] = [];
  if (headline) lines.push(headline, "");
  for (const b of blocks) {
    lines.push(b.heading.toUpperCase());
    if (b.key === "experience") {
      for (const r of b.roles) {
        lines.push(`${r.title} - ${r.company}${r.location ? `, ${r.location}` : ""} (${r.dates})`);
        for (const x of r.bullets) lines.push(`- ${x}`);
        lines.push("");
      }
      continue;
    }
    if (b.key === "certifications") lines.push(...b.items.map((x) => `- ${x}`));
    else if ("lines" in b) lines.push(...b.lines);
    else lines.push(b.text);
    lines.push("");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
