import type { CreateAnswersStructured } from "@/lib/app/cv-ai/core";
import type { AI_UI_COPY } from "@/lib/app/copy-ai-ui";

/**
 * APP-558 · "Criar o meu CV" draft and how it becomes the CREATE answers. Pure (tested with the server's CREATE validator).
 * The answers are structured (one field per fact), the shape the server's CREATE check compares field by field.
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
/**
 * QA R2-I1 · phones: the numeric keypad has no "/". While typing, digits get the "/" after the month ("032021" → "03/2021");
 * "3/2021", "03-2021" and "03.2021" are accepted too. `final` (on leaving the field and before sending) also pads the month
 * ("3/2021" → "03/2021"). The value sent is always the normalised MM/AAAA string.
 */
export function formatMonthInput(raw: string, final = false): string {
  const t = raw.replace(/\s+/g, "").replace(/[-.]/g, "/");
  let out: string;
  if (t.includes("/")) {
    const [m = "", y = ""] = t.split("/");
    out = `${m.replace(/\D/g, "").slice(0, 2)}/${y.replace(/\D/g, "").slice(0, 4)}`;
  } else {
    // A month can only start with 0 or 1: "9" is September ("09"), so "92024" reads as 09/2024.
    const raw = t.replace(/\D/g, "");
    const d = (/^[2-9]/.test(raw) ? `0${raw}` : raw).slice(0, 6);
    out = d.length <= 2 ? d : `${d.slice(0, 2)}/${d.slice(2)}`;
  }
  if (final) {
    const m = /^(\d{1,2})\/(\d{4})$/.exec(out);
    if (m) out = `${m[1]!.padStart(2, "0")}/${m[2]}`;
  }
  return out;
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

/** Language levels the person may write after the name ("Inglês C1", "Português nativo"). */
const LEVEL = /^(?:[abc][12]|nativo|nativa|native|nativo\/a|fluente|fluent|fluido|fluida|básico|básica|basic|intermédio|intermédia|intermediate|intermedio|intermedia|avançado|avançada|advanced|avanzado|avanzada|bilingue|bilíngue|bilingual|bilingüe)$/i;
function language(item: string): { name: string; level: string } {
  const words = item.trim().split(/\s+/);
  const last = words[words.length - 1] ?? "";
  return words.length > 1 && LEVEL.test(last) ? { name: words.slice(0, -1).join(" "), level: last } : { name: item.trim(), level: "" };
}
const list = (v: string) => v.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);

/**
 * The draft as STRUCTURED answers (worker 529447a, QA B1): one field per fact, exactly as the person typed it (dates
 * included, Lead 8), so the server compares each company, title, school and date with its own field. Empty entries are left out.
 */
export function draftAnswers(d: CreateDraft, ui: UI): CreateAnswersStructured {
  const k = ui.cv.create;
  return {
    targetRole: d.targetRole.trim().slice(0, 160),
    experiences: d.exps
      .filter((e) => e.company.trim() || e.title.trim() || e.did.trim())
      .slice(0, 12)
      .map((e) => ({ company: e.company.trim(), title: e.title.trim(), start: formatMonthInput(e.start, true), end: formatMonthInput(e.end, true), did: e.did.trim().slice(0, 2000), results: e.results.trim().slice(0, 1000) })),
    education: d.edus.filter((e) => e.school.trim() || e.course.trim()).slice(0, 8).map((e) => ({ school: e.school.trim(), degree: e.course.trim(), start: "", end: e.year.trim() })),
    skills: list(d.skills).slice(0, 40).map((x) => x.slice(0, 80)),
    languages: list(d.languages).slice(0, 10).map(language),
    other: d.years.trim() ? `${k.years}: ${d.years.trim()}`.slice(0, 2000) : "",
  };
}

/** What the review step shows: one block per section, in the person's words. */
export function draftSummary(d: CreateDraft, ui: UI): { title: string; lines: string[] }[] {
  const k = ui.cv.create;
  const a = draftAnswers(d, ui);
  const out: { title: string; lines: string[] }[] = [{ title: k.targetRole, lines: [a.targetRole || k.empty] }];
  if (d.years.trim()) out.push({ title: k.years, lines: [d.years.trim()] });
  a.experiences.forEach((e, i) =>
    out.push({ title: `${k.steps.experience} ${i + 1}`, lines: [`${k.company}: ${e.company}`, `${k.jobTitle}: ${e.title}`, `${k.start}: ${e.start || "—"} · ${k.end}: ${e.end || "—"}`, e.did, e.results].filter(Boolean) }),
  );
  a.education.forEach((e, i) => out.push({ title: `${k.steps.education} ${i + 1}`, lines: [e.school, e.degree, e.end].filter(Boolean) }));
  if (a.skills.length) out.push({ title: k.skills, lines: [a.skills.join(", ")] });
  if (a.languages.length) out.push({ title: k.languages, lines: [a.languages.map((l) => [l.name, l.level].filter(Boolean).join(" ")).join(", ")] });
  return out;
}
