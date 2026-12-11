import type { CvAiItem, JobPrepItem, TaskKind } from "./types";

/**
 * APP-556 · JSON schemas for structured outputs (`output_config.format`), one per task family, matching the result
 * contracts the server validates (job-prep `jobPrepOutputSchema`, cv-ai `runnerCvAiResultSchema` and
 * `runnerCvCreateResultSchema`). Structured outputs need `additionalProperties: false` on every object and do not take
 * length limits, so the limits are stated in the prompts and enforced again by the server.
 */
type Schema = Record<string, unknown>;
const str: Schema = { type: "string" };
const strs: Schema = { type: "array", items: str };
const obj = (properties: Record<string, Schema>): Schema => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

export const CV_DOC_SCHEMA = obj({
  headline: str,
  summary: str,
  experience: { type: "array", items: obj({ company: str, title: str, start: str, end: str, location: str, bullets: strs }) },
  education: { type: "array", items: obj({ institution: str, degree: str, year: str }) },
  skills: strs,
  languages: { type: "array", items: obj({ language: str, level: str }) },
  certifications: strs,
  links: strs,
});

const GAPS = { type: "array", items: obj({ requirement: str, why: str, question: str }) };
/** A wording change with its reason (REVIEW, LANGUAGE and the job-tailored CV share it). */
const CHANGES = {
  type: "array",
  items: obj({ field: { type: "string", enum: ["headline", "summary", "skills", "bullet"] }, role: { type: "integer" }, bullet: { type: "integer" }, before: str, after: str, why: str }),
};

/** CV tailored to a role + short message (A2–A4). `gaps` is required: an empty list when nothing is missing. */
export const JOB_PREP_SCHEMA = obj({
  headline: str,
  summary: str,
  skills: strs,
  bullets: { type: "array", items: strs },
  message: str,
  notes: strs,
  gaps: GAPS,
  changes: CHANGES,
  injectionSuspected: { type: "boolean" },
});

/** Message only and cover letter (M2): only the text; the CV fields of the contract are filled from the item (unchanged). */
export const TEXT_SCHEMA = obj({
  message: str,
  notes: strs,
  gaps: GAPS,
  injectionSuspected: { type: "boolean" },
});

export const CV_AI_SCHEMA = obj({
  cv: CV_DOC_SCHEMA,
  changes: CHANGES,
  notes: strs,
  injectionSuspected: { type: "boolean" },
});

export const CV_CREATE_SCHEMA = obj({
  cv: CV_DOC_SCHEMA,
  questions: strs,
  notes: strs,
  injectionSuspected: { type: "boolean" },
});

export function schemaFor(kind: TaskKind): Schema {
  switch (kind) {
    case "JOB_PREP":
      return JOB_PREP_SCHEMA;
    case "MESSAGE":
    case "LETTER":
      return TEXT_SCHEMA;
    case "CREATE":
      return CV_CREATE_SCHEMA;
    default:
      return CV_AI_SCHEMA;
  }
}

/**
 * The model returns every field (structured outputs require them); the server contract has a few optional ones. Fix-ups
 * that only drop what the contract does not expect: change `role`/`bullet` are omitted for headline/summary/skills, and an
 * empty experience `location` / education `year` (absent in the source) goes back to absent.
 */
export function toContract(kind: TaskKind, parsed: Record<string, unknown>, item?: JobPrepItem | CvAiItem): Record<string, unknown> {
  const without = (o: Record<string, unknown>, keys: string[]) => {
    const copy = { ...o };
    for (const k of keys) delete copy[k];
    return copy;
  };
  const cleanCv = (cv: Record<string, unknown>) => ({
    ...cv,
    experience: (cv.experience as Record<string, unknown>[] | undefined)?.map((e) => (e.location === "" ? without(e, ["location"]) : e)),
    education: (cv.education as Record<string, unknown>[] | undefined)?.map((e) => (e.year === "" ? without(e, ["year"]) : e)),
    links: [],
  });
  if (kind === "JOB_PREP") {
    const changes = (parsed.changes as Record<string, unknown>[] | undefined)?.map((c) => (c.field === "bullet" ? c : without(c, ["role", "bullet"])));
    return { ...parsed, changes: changes ?? [] };
  }
  if (kind === "REVIEW" || kind === "LANGUAGE") {
    const changes = (parsed.changes as Record<string, unknown>[] | undefined)?.map((c) => (c.field === "bullet" ? c : without(c, ["role", "bullet"])));
    return { ...parsed, cv: cleanCv(parsed.cv as Record<string, unknown>), changes };
  }
  if (kind === "CREATE") return { ...parsed, cv: cleanCv(parsed.cv as Record<string, unknown>) };
  if ((kind === "MESSAGE" || kind === "LETTER") && item && "job" in item) {
    // The person applies with their CV as it is: the contract's CV fields are the CV's own, never model output.
    return { headline: item.cv.headline, summary: item.cv.summary, skills: item.cv.skills, bullets: item.cv.experience.map((e) => e.bullets), ...parsed };
  }
  return parsed;
}

/** Same bound as the server's jobPrepOutputSchema (`gaps` max 8). */
export const GAPS_MAX = 8;
/** Same bounds as the server contract (job-prep `jobPrepOutputSchema`). */
export const NOTES_MAX = 6;
export const NOTE_CHARS_MAX = 240;
export const CHANGES_LIMIT = 25;
/**
 * Codex tuning (07/12) · Codex path only: gpt-6.1-sol sometimes lists every requirement of a long ad as a gap (12–21),
 * and the server rejects the whole answer as `schema` (gaps max 8). Gaps are questions to the person, never CV text,
 * so keeping the first 8 (the prompt asks for the most important first) drops no fact and adds nothing. Everything else
 * is left exactly as Codex returned it, for the server to judge.
 */
export function codexNormalize(kind: TaskKind, json: Record<string, unknown>): Record<string, unknown> {
  if (kind !== "JOB_PREP" && kind !== "MESSAGE" && kind !== "LETTER") return json;
  let out = json;
  if (Array.isArray(out.gaps) && out.gaps.length > GAPS_MAX) out = { ...out, gaps: out.gaps.slice(0, GAPS_MAX) };
  // F0.2 · tips and the change list are explanations, never CV text: over the server's bounds (6 notes of 240 characters, 25
  // changes) the extra ones are dropped, so a chatty answer is not thrown away whole. Nothing is shortened mid-sentence.
  if (Array.isArray(out.notes) && (out.notes.length > NOTES_MAX || out.notes.some((n) => typeof n === "string" && n.length > NOTE_CHARS_MAX))) {
    out = { ...out, notes: out.notes.filter((n) => typeof n !== "string" || n.length <= NOTE_CHARS_MAX).slice(0, NOTES_MAX) };
  }
  if (kind === "JOB_PREP" && Array.isArray(out.changes) && out.changes.length > CHANGES_LIMIT) out = { ...out, changes: out.changes.slice(0, CHANGES_LIMIT) };
  return out;
}

/** Round 9 · the verifier's answer: every claim of the output the source does not support. */
export const VERIFIER_SCHEMA = obj({
  unsupported: {
    type: "array",
    items: obj({ text: str, category: { type: "string", enum: ["employer", "school", "credential", "tool", "skill", "number", "date", "language", "seniority", "leadership", "other"] }, reason: str }),
  },
});
