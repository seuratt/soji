import { z } from "zod";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { lisbonDay } from "@/lib/app/weekly/core";
import { INJECTION_RE, MARKER_RE, MAX_RESULT_BYTES, nameInSource, numbersIn, quoteInSource, sourceIndex } from "@/lib/cv/validate";
import { ASSIST_VERB, LEAD_VERB } from "@/lib/cv/evidence";
import { redactForAgent } from "@/lib/cv/redact";
import { CV_DOC_LOCALES, type CvDoc, type CvDocLocale } from "@/lib/cv/render";

/**
 * CV AI review and other-language versions (spec ESPECIFICACAO_CV_IA_E_VERSOES_2026-11-12 §4, §7). Pure: quota week, the result
 * contract and the blocking validation (no invented numbers, employers, titles, dates, links or placeholders). No human approval:
 * whatever passes here is delivered, so every check that protects the person is blocking.
 */
/**
 * @deprecated APP-559: there is no separate CV AI quota any more; every AI kind uses the one weekly pool (`aiPoolCounts`,
 * job-prep `jobPrepAllowance`). Kept only so older references compile.
 */
export const AI_REQUESTS_PER_WEEK = 10;
export const LEASE_MS = 30 * 60_000;
export const MAX_ATTEMPTS = 3;
/** Owner alert when the whole platform passes this many AI requests in one Lisbon day (decision 2026-11-12: alert only, no hard stop). */
export const DAILY_ALERT_DEFAULT = 50;
export const dailyAlertThreshold = () => {
  const n = Number(process.env.CV_AI_DAILY_ALERT);
  return Number.isInteger(n) && n > 0 ? n : DAILY_ALERT_DEFAULT;
};

/** APP-556 (A5): "CREATE" writes a first CV from the person's guided answers and profile (no source CV text to keep). */
export const AI_KINDS = ["REVIEW", "LANGUAGE", "CREATE"] as const;
export type AiKind = (typeof AI_KINDS)[number];
export const AI_STATUSES = ["QUEUED", "CLAIMED", "READY", "FAILED"] as const;
export type AiStatus = (typeof AI_STATUSES)[number];
/** Statuses that use one of the week's requests. FAILED never counts: a failure on our side does not cost the person anything. */
export const COUNTED: AiStatus[] = ["QUEUED", "CLAIMED", "READY"];
/** Target languages for "other language": Latin script only, the PDF font has no other glyphs (spec §8.3). */
export const AI_TARGET_LOCALES: readonly CvDocLocale[] = CV_DOC_LOCALES;
/** Sources the AI review may start from (decision 2026-11-12: Market Match versions are already tailored to a job). */
export const REVIEWABLE_SOURCES = ["BASE", "MANUAL", "AI_REVIEW", "AI_LANG"];

/** Monday (Lisbon) of the week `now` falls in, as "YYYY-MM-DD". Monday 00:00 starts a new week; Sunday 23:59 is still the old one. */
export function quotaWeek(now: Date): string {
  const d = new Date(`${lisbonDay(now)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
/** Next Monday after the quota week (when the requests come back). */
export function nextQuotaMonday(now: Date): string {
  const d = new Date(`${quotaWeek(now)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}

const strings = (doc: CvDoc) => [
  doc.headline,
  doc.summary,
  ...doc.experience.flatMap((e) => [e.title, e.company, e.start, e.end, e.location ?? "", ...e.bullets]),
  ...doc.education.flatMap((e) => [e.institution, e.degree, e.year ?? ""]),
  ...doc.skills,
  ...doc.languages.flatMap((l) => [l.language, l.level]),
  ...doc.certifications,
];
export const docText = (doc: CvDoc) => strings(doc).join("\n");

/**
 * What goes to the runner: the version without links (they never change) and with free text redacted. Returns null when the
 * redaction would change the text (an e-mail, phone, address or ID inside the CV words): that CV must not leave the server.
 */
export function docForAgent(doc: CvDoc): CvDoc | null {
  const changed = strings(doc).some((s) => redactForAgent(s) !== s);
  if (changed) return null;
  return { ...doc, links: [] };
}

/** What the runner hands back (spec §7.3). Bounded so a bad answer cannot flood the database. */
export const runnerCvAiResultSchema = z.object({
  cv: cvDocSchema,
  changes: z
    .array(
      z.object({
        field: z.enum(["headline", "summary", "skills", "bullet"]),
        role: z.number().int().min(0).max(11).optional(),
        bullet: z.number().int().min(0).max(7).optional(),
        before: z.string().max(300),
        after: z.string().max(300),
        why: z.string().max(240),
      }),
    )
    .max(25),
  notes: z.array(z.string().max(240)).max(6),
  injectionSuspected: z.boolean(),
});
export type CvAiResult = z.infer<typeof runnerCvAiResultSchema>;

export type CvAiIssue =
  | "size"
  | "schema"
  | "experience_shape"
  | "employer_changed"
  | "title_changed"
  | "dates_changed"
  | "facts_changed"
  | "new_number"
  | "new_link"
  | "placeholder"
  | "new_skill"
  | "change_not_in_source"
  | "injection"
  | "ownership"
  | "title_length"
  | "missing_text";

/** "Present" in every document language: an open role may say any of these, and a translation swaps one for another. */
export const PRESENT_WORDS = ["present", "current", "now", "atual", "atualmente", "presente", "actualidad", "actual", "hoy", "présent", "aujourd'hui", "heute", "gegenwart", "derzeit", "oggi", "attuale"];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const isPresent = (s: string) => PRESENT_WORDS.map(fold).includes(fold(s));
const same = (a: string | undefined, b: string | undefined) => (a ?? "").replace(/\s+/g, " ").trim() === (b ?? "").replace(/\s+/g, " ").trim();
const sameDate = (src: string, out: string, translating: boolean) => same(src, out) || (translating && isPresent(src) && isPresent(out));
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => same(x, b[i]));
/**
 * A translated title or degree stays within ±60% of the original length (spec §7.4), plus 12 characters of slack: short titles
 * grow a lot in translation ("AI Rater" → "Avaliador de IA") without saying more.
 */
const lengthOk = (out: string, src: string) => !src.length || (out.length >= src.length * 0.4 && out.length <= src.length * 1.6 + 12);
const PLACEHOLDER_RE = /\[[^\]]*\]|\bTBD\b|\bTODO\b|\bXX+\b|\{\{|lorem ipsum/i;
const URL_RE = /https?:\/\/\S+|www\.\S+/i;
const SENIOR_CLAIM = /\b(senior|sr\.?|lead|principal|head of|director|manager|chief|staff|s[eé]nior|diretor|director[a]?|gerente|chefe|jefe|responsable)\b/i;

export type CvAiValidation = { ok: true; cv: CvDoc; result: CvAiResult } | { ok: false; issues: CvAiIssue[]; injection: boolean };

/**
 * Blocking checks on a runner answer (spec §7.4). `source` is the version the person asked about (with its links).
 * REVIEW: same language, only headline, summary, skills (order or wording of skills already in the text) and bullets may change.
 * LANGUAGE: a faithful translation — employers, schools, dates (bar "Present"), certifications and links stay; titles and degrees
 * may be translated within ±60% of their length. Both: no new numbers, links, placeholders; no injected instructions.
 * On success the links are restored from the source (they were never sent).
 */
export function validateCvAiResult(raw: unknown, source: CvDoc, kind: AiKind): CvAiValidation {
  const issues = new Set<CvAiIssue>();
  const fail = (injection = false): CvAiValidation => ({ ok: false, issues: [...issues], injection });
  if (Buffer.byteLength(JSON.stringify(raw ?? null)) > MAX_RESULT_BYTES) {
    issues.add("size");
    return fail();
  }
  const parsed = runnerCvAiResultSchema.safeParse(raw);
  if (!parsed.success) {
    issues.add("schema");
    return fail();
  }
  const r = parsed.data;
  const cv = { ...r.cv, links: source.links } as CvDoc;
  const translating = kind === "LANGUAGE";
  const srcText = docText(source);
  const src = sourceIndex(srcText);
  const outText = [docText(cv), ...r.changes.flatMap((c) => [c.after, c.why]), ...r.notes].join("\n");

  // Injection: the runner says so, or the answer carries instructions. Rejected and reported to the owner by the caller.
  const injection = r.injectionSuspected || INJECTION_RE.test(outText);
  if (injection) {
    issues.add("injection");
    return fail(true);
  }

  // Experience: same roles, same order; employers and dates never change.
  if (cv.experience.length !== source.experience.length) issues.add("experience_shape");
  cv.experience.forEach((e, i) => {
    const s = source.experience[i];
    if (!s) return;
    if (!same(e.company, s.company)) issues.add("employer_changed");
    if (!sameDate(s.start, e.start, translating) || !sameDate(s.end, e.end, translating)) issues.add("dates_changed");
    if (!same(e.location, s.location) && !translating) issues.add("facts_changed");
    if (translating) {
      if (e.bullets.length !== s.bullets.length) issues.add("experience_shape");
      if (!lengthOk(e.title, s.title)) issues.add("title_length");
    } else if (!same(e.title, s.title)) issues.add("title_changed");
  });

  // Education, certifications, links: identical (a translation may translate the degree, within the same length limits).
  if (cv.education.length !== source.education.length) issues.add("facts_changed");
  cv.education.forEach((e, i) => {
    const s = source.education[i];
    if (!s) return;
    if (!same(e.institution, s.institution) || !same(e.year, s.year)) issues.add("facts_changed");
    if (translating) {
      if (!lengthOk(e.degree, s.degree)) issues.add("title_length");
    } else if (!same(e.degree, s.degree)) issues.add("facts_changed");
  });
  if (!sameList(cv.certifications, source.certifications)) issues.add("facts_changed");
  // Languages: the same ones; names and levels may only be translated.
  if (cv.languages.length !== source.languages.length) issues.add("facts_changed");
  else if (!translating && cv.languages.some((l, i) => !same(l.language, source.languages[i]!.language) || !same(l.level, source.languages[i]!.level))) issues.add("facts_changed");

  // Text that was there must still be there.
  if ((source.summary && !cv.summary) || (source.headline && !cv.headline)) issues.add("missing_text");

  // Skills: a review may reorder and reword only what the CV already says; a translation keeps the same number.
  if (translating) {
    if (cv.skills.length !== source.skills.length) issues.add("new_skill");
  } else if (cv.skills.some((k) => !nameInSource(k, src))) issues.add("new_skill");

  // No new numbers anywhere the person reads (years and percentages included).
  const known = new Set(numbersIn(srcText));
  if ([...new Set(numbersIn(outText))].some((n) => !known.has(n))) issues.add("new_number");
  // No links in the words, no placeholders.
  if (URL_RE.test(outText)) issues.add("new_link");
  // Placeholders: brackets, TBD, "XX"… unless the very same text is already in the source.
  const placeholders = [...outText.matchAll(new RegExp(PLACEHOLDER_RE.source, "gi"))].map((m) => m[0]);
  if (placeholders.some((p) => !srcText.includes(p)) || (outText.match(MARKER_RE) ?? []).length) issues.add("placeholder");

  // Every "before" in the change list is text from the source (a translation quotes the source too).
  if (r.changes.some((c) => c.before.trim() && !quoteInSource(c.before, src))) issues.add("change_not_in_source");

  // Responsibility: a role that only supported/assisted does not become led/managed; no seniority the CV never states.
  if (!translating) {
    cv.experience.forEach((e, i) => {
      const s = source.experience[i];
      if (!s) return;
      const before = s.bullets.join(" ");
      if (!LEAD_VERB.test(before) && LEAD_VERB.test(e.bullets.join(" "))) issues.add("ownership");
      if (ASSIST_VERB.test(before) && !ASSIST_VERB.test(e.bullets.join(" ")) && LEAD_VERB.test(e.bullets.join(" "))) issues.add("ownership");
    });
    // Seniority: a senior word in the headline or summary that the CV never uses anywhere ("lead" in "the QA lead" does not license "Director").
    const seniorWords = (t: string) => [...t.matchAll(new RegExp(SENIOR_CLAIM.source, "gi"))].map((m) => fold(m[0]));
    const knownSenior = new Set(seniorWords(srcText));
    if (seniorWords(`${cv.headline} ${cv.summary}`).some((w) => !knownSenior.has(w))) issues.add("ownership");
  }
  return issues.size ? fail() : { ok: true, cv, result: r };
}

/**
 * APP-556 (A5) · "Criar o meu CV": the guided answers (one entry per section question) the new CV is written from. Plain text,
 * bounded, no contacts (checked with the same redaction as docForAgent before anything leaves the server).
 */
export const createAnswersSchema = z.object({
  targetRole: z.string().max(160).default(""),
  answers: z.array(z.object({ section: z.enum(["summary", "experience", "education", "skills", "languages", "certifications", "other"]), question: z.string().max(300), answer: z.string().max(2000) })).min(1).max(40),
});
export type CreateAnswers = z.infer<typeof createAnswersSchema>;

/** What the worker returns for CREATE: the CV, up to 5 questions for real numbers the person may know, notes. */
export const runnerCvCreateResultSchema = z.object({
  cv: cvDocSchema,
  questions: z.array(z.string().max(240)).max(5),
  notes: z.array(z.string().max(240)).max(6),
  injectionSuspected: z.boolean(),
});
export type CvCreateResult = z.infer<typeof runnerCvCreateResultSchema>;
export type CvCreateValidation = { ok: true; cv: CvDoc; result: CvCreateResult } | { ok: false; issues: CvAiIssue[]; injection: boolean };

/** Every fact of a created CV must come from the answers or the profile base: employers, titles, schools, dates, numbers. */
export function validateCvCreate(raw: unknown, base: CvDoc, input: CreateAnswers): CvCreateValidation {
  const issues = new Set<CvAiIssue>();
  const fail = (injection = false): CvCreateValidation => ({ ok: false, issues: [...issues], injection });
  if (Buffer.byteLength(JSON.stringify(raw ?? null)) > MAX_RESULT_BYTES) return issues.add("size"), fail();
  const parsed = runnerCvCreateResultSchema.safeParse(raw);
  if (!parsed.success) return issues.add("schema"), fail();
  const r = parsed.data;
  const cv = { ...r.cv, links: base.links } as CvDoc;
  const srcText = [docText(base), input.targetRole, ...input.answers.flatMap((a) => [a.question, a.answer])].join("\n");
  const src = sourceIndex(srcText);
  const outText = [docText(cv), ...r.questions, ...r.notes].join("\n");
  if (r.injectionSuspected || INJECTION_RE.test(outText)) return issues.add("injection"), fail(true);
  const inSource = (t: string | undefined) => !t?.trim() || fold(srcText).includes(fold(t));
  // Facts: every employer, school and date is written somewhere in the answers or the profile.
  for (const e of cv.experience) {
    if (!inSource(e.company)) issues.add("employer_changed");
    if (!inSource(e.start) && !isPresent(e.start)) issues.add("dates_changed");
    if (!inSource(e.end) && !isPresent(e.end)) issues.add("dates_changed");
    if (!nameInSource(e.title, src) && !inSource(e.title)) issues.add("title_changed");
  }
  for (const e of cv.education) if (!inSource(e.institution) || !inSource(e.year)) issues.add("facts_changed");
  for (const c of cv.certifications) if (!inSource(c)) issues.add("facts_changed");
  if (cv.skills.some((k) => !nameInSource(k, src) && !inSource(k))) issues.add("new_skill");
  const known = new Set(numbersIn(srcText));
  if ([...new Set(numbersIn(docText(cv)))].some((n) => !known.has(n))) issues.add("new_number");
  if (URL_RE.test(outText)) issues.add("new_link");
  const placeholders = [...outText.matchAll(new RegExp(PLACEHOLDER_RE.source, "gi"))].map((m) => m[0]);
  if (placeholders.some((p) => !srcText.includes(p)) || (outText.match(MARKER_RE) ?? []).length) issues.add("placeholder");
  if (!cv.experience.length && !cv.summary.trim()) issues.add("missing_text");
  return issues.size ? fail() : { ok: true, cv, result: r };
}
