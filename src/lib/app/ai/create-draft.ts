import type { CreateAnswers } from "@/lib/app/cv-ai/core";
import type { AI_UI_COPY } from "@/lib/app/copy-ai-ui";

/**
 * APP-558 · "Criar o meu CV" draft and how it becomes the CREATE answers. Pure (tested with the server's CREATE validator).
 * Interim until the structured answers (worker branch) land: one answer per section, one "Label: value." line per field.
 */
type UI = (typeof AI_UI_COPY)["en"];
export type CreatePrefill = {
  targetRole: string;
  experience: { company: string; title: string; start: string; end: string; did: string }[];
  education: { school: string; course: string; year: string }[];
  skills: string;
  languages: string;
};
export type Exp = { company: string; title: string; start: string; end: string; did: string; results: string };
export type Edu = { school: string; course: string; year: string };
export type CreateDraft = { targetRole: string; years: string; exps: Exp[]; edus: Edu[]; skills: string; languages: string };
export const STEPS = ["role", "experience", "education", "skills", "languages", "review"] as const;
export type Step = (typeof STEPS)[number];
export type CreateStep = Step;
/** Lead decision 8: one month format, MM/AAAA, sent exactly as typed. Profile dates (YYYY-MM) are shown that way. */
export const MONTH_RE = /^(0[1-9]|1[0-2])\/\d{4}$/;
export function toMonth(v: string | null | undefined): string {
  const t = (v ?? "").trim();
  const iso = /^(\d{4})-(\d{2})$/.exec(t);
  if (iso) return `${iso[2]}/${iso[1]}`;
  return MONTH_RE.test(t) ? t : "";
}
export const emptyExp = (): Exp => ({ company: "", title: "", start: "", end: "", did: "", results: "" });
export const emptyEdu = (): Edu => ({ school: "", course: "", year: "" });

export function draftFromPrefill(p: CreatePrefill | null | undefined): CreateDraft {
  return {
    targetRole: p?.targetRole ?? "",
    years: "",
    exps: p?.experience.length ? p.experience.map((e) => ({ ...e, start: toMonth(e.start), end: toMonth(e.end), results: "" })) : [emptyExp()],
    edus: p?.education.length ? p.education : [emptyEdu()],
    skills: p?.skills ?? "",
    languages: p?.languages ?? "",
  };
}

/** The draft as guided answers (one per section question), in the person's words; empty entries are left out. */
export function draftAnswers(d: CreateDraft, ui: UI): CreateAnswers {
  const k = ui.cv.create;
  // QA B1 (interim, until the structured answers land): "label: value" pairs with lowercase labels, joined by "; " and
  // ended with a full stop. A capitalised label right next to a name ("Empresa: Loja Azul\nCargo") read as a longer,
  // "shortened" name to the server's CREATE check; this shape passes it (tested with the real validator).
  const clean = (v: string) => v.trim().replace(/\s*\n+\s*/g, "; ").replace(/[.;]+$/, "");
  const lbl = (label: string) => label.replace(/[?¿:]+$/, "").replace(/^¿/, "").replace(/\s*\(.*\)\s*$/, "").toLocaleLowerCase();
  const line = (label: string, v: string) => (v.trim() ? `${lbl(label)}: ${clean(v)}` : "");
  const join = (parts: string[]) => {
    const t = parts.filter(Boolean).join("; ");
    return t ? `${t}.` : "";
  };
  const answers: CreateAnswers["answers"] = [];
  if (d.years.trim()) answers.push({ section: "summary", question: k.years, answer: d.years.trim() });
  for (const e of d.exps) {
    const text = join([line(k.company, e.company), line(k.jobTitle, e.title), line(k.start, e.start), line(k.end, e.end), line(k.did, e.did), line(k.results, e.results)]);
    if (e.company.trim() || e.title.trim() || e.did.trim()) answers.push({ section: "experience", question: k.steps.experience, answer: text.slice(0, 2000) });
  }
  for (const e of d.edus) {
    const text = join([line(k.school, e.school), line(k.course, e.course), line(k.year, e.year)]);
    if (text) answers.push({ section: "education", question: k.steps.education, answer: text.slice(0, 2000) });
  }
  if (d.skills.trim()) answers.push({ section: "skills", question: k.skills, answer: d.skills.trim().slice(0, 2000) });
  if (d.languages.trim()) answers.push({ section: "languages", question: k.languages, answer: d.languages.trim().slice(0, 2000) });
  if (!answers.length) answers.push({ section: "summary", question: k.targetRole, answer: d.targetRole.trim() });
  return { targetRole: d.targetRole.trim().slice(0, 160), answers: answers.slice(0, 40) };
}

