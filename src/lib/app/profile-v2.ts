import { MAX_TARGET_ROLES } from "./profile-schema";
import { duplicateLanguageIndex } from "./onboarding-v2";
import { PROFILE_LIMITS as L } from "./profile-limits";

/** The professional profile as the server loads it (`loadProfile`). Moved here from the v1 editor in APP-539. */
export type ProfileData = {
  about: { headline: string; summary: string };
  experiences: { title: string; company: string; startDate: string | null; endDate: string | null; current: boolean; bullets: string[] }[];
  education: { school: string; degree: string; field: string; startDate: string | null; endDate: string | null }[];
  skills: string[];
  certificates: { name: string; issuer: string; date: string; url: string; academy: boolean }[];
  preferences: { targetRoles: string[]; targetField: string | null; minHourlyUsd: number | null; hoursPerWeek: number | null; timezones: string[]; excludedPlatforms: string[] };
  eligibility: { country: string; languages: { code: string; level: string }[]; workAuth: { country: string; status: string }[]; paymentMethods: string[] };
  links: { type: string; url: string }[];
};

/**
 * Perfil v2 (APP-529, PLANO_REDESIGN_UX_UI.md §6 Perfil): the pure rules behind the completeness row ("Perfil 88 %
 * completo · falta X · porquê → Completar"), the editor sections and their validation. Tested in profile-v2.test.ts.
 */

/** Editor sections, in the order they appear in the editor (same server sections as `saveProfileSection`). */
export const EDITOR_SECTIONS = ["about", "experience", "education", "skills", "preferences", "eligibility", "links"] as const;
export type EditorSection = (typeof EDITOR_SECTIONS)[number];

/** Sections the free plan can save (the server rule in `saveProfileSection`: eligibility basics and preferences). */
export const FREE_SECTIONS: readonly EditorSection[] = ["preferences", "eligibility"];

export function sectionEditable(section: EditorSection, paid: boolean): boolean {
  return paid || FREE_SECTIONS.includes(section);
}

/**
 * Completeness steps, by weight (the same parts and weights as `completeness()` in profile.ts), with where the editor
 * opens for each one: the section and the id of the field that gets focus.
 */
export const PROFILE_STEPS = [
  { key: "roles", weight: 20, section: "preferences", field: "pf-roles", paidOnly: false },
  { key: "experience", weight: 20, section: "experience", field: "pf-exp-add", paidOnly: true },
  { key: "country", weight: 10, section: "eligibility", field: "pf-country", paidOnly: false },
  { key: "languages", weight: 10, section: "eligibility", field: "pf-lang-add", paidOnly: false },
  { key: "skills", weight: 10, section: "skills", field: "pf-skills", paidOnly: true },
  { key: "headline", weight: 8, section: "about", field: "pf-headline", paidOnly: true },
  { key: "payment", weight: 8, section: "eligibility", field: "pf-payment", paidOnly: true },
  { key: "rate", weight: 6, section: "preferences", field: "pf-rate", paidOnly: false },
  { key: "education", weight: 4, section: "education", field: "pf-edu-add", paidOnly: true },
  { key: "links", weight: 4, section: "links", field: "pf-link-add", paidOnly: true },
] as const satisfies readonly { key: string; weight: number; section: EditorSection; field: string; paidOnly: boolean }[];

export type ProfileStepKey = (typeof PROFILE_STEPS)[number]["key"];
export type ProfileStep = (typeof PROFILE_STEPS)[number];

/** Which completeness parts are done, from the profile data (mirrors `completeness()` in profile.ts). */
export function stepDone(key: ProfileStepKey, d: ProfileData): boolean {
  switch (key) {
    case "roles":
      return d.preferences.targetRoles.length > 0;
    case "experience":
      return d.experiences.length > 0;
    case "country":
      return d.eligibility.country !== "";
    case "languages":
      return d.eligibility.languages.length > 0;
    case "skills":
      return d.skills.length >= 3;
    case "headline":
      return d.about.headline.trim() !== "";
    case "payment":
      return d.eligibility.paymentMethods.length > 0;
    case "rate":
      return d.preferences.minHourlyUsd != null;
    case "education":
      return d.education.length > 0;
    case "links":
      return d.links.length > 0;
  }
}

/**
 * The step the completeness row points to: the heaviest missing step the plan can edit. When every missing step needs
 * Pro (free plan), the heaviest missing one, marked `locked` (the row then explains it and offers the trial). `null` at
 * 100 %.
 */
export function nextProfileStep(d: ProfileData, paid: boolean): { step: ProfileStep; locked: boolean } | null {
  const missing = PROFILE_STEPS.filter((s) => !stepDone(s.key, d));
  if (missing.length === 0) return null;
  const editable = missing.find((s) => paid || !s.paidOnly);
  if (editable) return { step: editable, locked: false };
  return { step: missing[0]!, locked: true };
}

// ---------------------------------------------------------------------------------------------------------------------
// Validation (mirrors the zod schemas of `saveProfileSection`, so the person sees the problem next to the field instead
// of a generic "Check the fields").

/** Plain keys, or a limit with its number ("tooMany:6", "tooLong:40") so the message can say the limit. */
export type FieldErrorKey = "required" | "endBeforeStart" | "url" | "date" | "rate" | "hours" | "status" | "future" | "invalid" | "duplicate" | `tooMany:${number}` | `tooLong:${number}`;
export type FieldErrors = Record<string, FieldErrorKey>;

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
const CERT_DATE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

export function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Integer from a text field ("20", " 20 "); "" → null; anything else → NaN (invalid). */
export function parseWhole(raw: string): number | null {
  const v = raw.trim();
  if (v === "") return null;
  return /^\d{1,4}$/.test(v) ? Number(v) : Number.NaN;
}

type Exp = ProfileData["experiences"][number];
type Edu = ProfileData["education"][number];
type Cert = ProfileData["certificates"][number];

const filled = (...v: (string | null | undefined)[]) => v.some((x) => (x ?? "").trim() !== "");

const tooLong = (v: string | null | undefined, max: number): FieldErrorKey | null => ((v ?? "").trim().length > max ? `tooLong:${max}` : null);
const put = (e: FieldErrors, id: string, k: FieldErrorKey | null) => {
  if (k && !e[id]) e[id] = k;
};

/** `currentMonth` (YYYY-MM, account time zone): a start date can't be after it (QA M6). */
export function validateExperience(items: Exp[], currentMonth?: string): FieldErrors {
  const e: FieldErrors = {};
  if (items.length > L.experiences) e["pf-exp-add"] = `tooMany:${L.experiences}`;
  items.forEach((x, i) => {
    if (!x.title.trim() && filled(x.company, x.startDate, x.endDate, x.bullets.join(""))) e[`pf-exp-${i}-title`] = "required";
    put(e, `pf-exp-${i}-title`, tooLong(x.title, L.expTitle));
    put(e, `pf-exp-${i}-company`, tooLong(x.company, L.expCompany));
    if (currentMonth && x.startDate && x.startDate > currentMonth) e[`pf-exp-${i}-start`] = "future";
    if (x.startDate && x.endDate && !x.current && x.endDate < x.startDate) e[`pf-exp-${i}-end`] = "endBeforeStart";
    const lines = x.bullets.map((b) => b.trim()).filter(Boolean);
    if (lines.length > L.bullets) e[`pf-exp-${i}-bullets`] = `tooMany:${L.bullets}`;
    else if (lines.some((b) => b.length > L.bulletLength)) e[`pf-exp-${i}-bullets`] = `tooLong:${L.bulletLength}`;
  });
  return e;
}

export function validateEducation(items: Edu[]): FieldErrors {
  const e: FieldErrors = {};
  if (items.length > L.education) e["pf-edu-add"] = `tooMany:${L.education}`;
  items.forEach((x, i) => {
    if (!x.school.trim() && filled(x.degree, x.field, x.endDate)) e[`pf-edu-${i}-school`] = "required";
    put(e, `pf-edu-${i}-school`, tooLong(x.school, L.eduText));
    put(e, `pf-edu-${i}-degree`, tooLong(x.degree, L.eduText));
    put(e, `pf-edu-${i}-field`, tooLong(x.field, L.eduText));
  });
  return e;
}

export function validateCertificates(items: Cert[]): FieldErrors {
  const e: FieldErrors = {};
  if (items.filter((x) => !x.academy).length > L.certificates) e["pf-cert-add"] = `tooMany:${L.certificates}`;
  items.forEach((x, i) => {
    if (x.academy) return;
    if (!x.name.trim() && filled(x.issuer, x.date, x.url)) e[`pf-cert-${i}-name`] = "required";
    put(e, `pf-cert-${i}-name`, tooLong(x.name, L.certText));
    put(e, `pf-cert-${i}-issuer`, tooLong(x.issuer, L.certText));
    if (x.date.trim() && !CERT_DATE.test(x.date.trim())) e[`pf-cert-${i}-date`] = "date";
    if (x.url.trim() && !isHttpUrl(x.url)) e[`pf-cert-${i}-url`] = "url";
    put(e, `pf-cert-${i}-url`, tooLong(x.url, L.url));
  });
  return e;
}

/** Skills text field (comma separated): at most L.skills items of L.skillLength characters. */
export function validateSkills(raw: string): FieldErrors {
  const items = splitList(raw);
  if (items.length > L.skills) return { "pf-skills": `tooMany:${L.skills}` };
  if (items.some((x) => x.length > L.skillLength)) return { "pf-skills": `tooLong:${L.skillLength}` };
  return {};
}

export function validateLinks(items: { type: string; url: string }[]): FieldErrors {
  const e: FieldErrors = {};
  if (items.filter((x) => x.url.trim()).length > L.links) e["pf-link-add"] = `tooMany:${L.links}`;
  items.forEach((x, i) => {
    if (x.url.trim() && !isHttpUrl(x.url)) e[`pf-link-${i}-url`] = "url";
    put(e, `pf-link-${i}-url`, tooLong(x.url, L.url));
  });
  return e;
}

/** Comma list field: at most `max` items of `len` characters. */
function listLimits(raw: string, max: number, len: number): FieldErrorKey | null {
  const items = splitList(raw);
  if (items.length > max) return `tooMany:${max}`;
  return items.some((x) => x.length > len) ? `tooLong:${len}` : null;
}

export function validatePreferences(p: { rate: string; hours: string; timezones?: string; excluded?: string }): FieldErrors {
  const e: FieldErrors = {};
  const rate = parseWhole(p.rate);
  if (rate !== null && (Number.isNaN(rate) || rate > L.rateMax)) e["pf-rate"] = "rate";
  const hours = parseWhole(p.hours);
  if (hours !== null && (Number.isNaN(hours) || hours < L.hoursMin || hours > L.hoursMax)) e["pf-hours"] = "hours";
  put(e, "pf-tz", listLimits(p.timezones ?? "", L.timezones, L.timezoneLength));
  put(e, "pf-excluded", listLimits(p.excluded ?? "", L.excluded, L.excludedLength));
  return e;
}

export function validateWorkAuth(items: { country: string; status: string }[]): FieldErrors {
  const e: FieldErrors = {};
  if (items.length > L.workAuth) e["pf-wa-add"] = `tooMany:${L.workAuth}`;
  items.forEach((x, i) => {
    if (x.country && !x.status.trim()) e[`pf-wa-${i}-status`] = "status";
    put(e, `pf-wa-${i}-status`, tooLong(x.status, L.workAuthStatus));
  });
  return e;
}

export function validateLanguages(items: { code: string; level: string }[]): FieldErrors {
  if (items.length > L.languages) return { "pf-lang-add": `tooMany:${L.languages}` };
  // APP-533 QA I1: one row per language (the server refuses repeats too).
  const dup = duplicateLanguageIndex(items);
  return dup >= 0 ? { [`pf-lang-${dup}`]: "duplicate" } : {};
}

export function validateAbout(a: { headline: string; summary: string }): FieldErrors {
  const e: FieldErrors = {};
  put(e, "pf-headline", tooLong(a.headline, L.headline));
  put(e, "pf-summary", tooLong(a.summary, L.summary));
  return e;
}

/**
 * Maps a path the server schema rejected (`saveProfileSection` → `fields`, e.g. "items.2.title") to the editor field
 * id. `kept` holds, per list, which draft rows were sent (empty rows are dropped before sending), so payload index 2
 * finds draft row 3 when row 1 was empty. Unknown paths → null (the form then says which section failed).
 */
export function serverFieldId(section: EditorSection, path: string, kept: Partial<Record<"items" | "certificates" | "links" | "workAuth", number[]>> = {}): string | null {
  const [head, idx, sub] = path.split(".");
  const row = (list: "items" | "certificates" | "links" | "workAuth") => (idx === undefined ? null : (kept[list]?.[Number(idx)] ?? Number(idx)));
  switch (section) {
    case "about":
      return head === "headline" ? "pf-headline" : head === "summary" ? "pf-summary" : null;
    case "experience": {
      if (head !== "items") return null;
      const r = row("items");
      if (r === null) return "pf-exp-add";
      const f = ({ title: "title", company: "company", startDate: "start", endDate: "end", bullets: "bullets" } as Record<string, string>)[sub ?? ""];
      return f ? `pf-exp-${r}-${f}` : `pf-exp-${r}-title`;
    }
    case "education": {
      if (head !== "items") return null;
      const r = row("items");
      if (r === null) return "pf-edu-add";
      const f = ({ school: "school", degree: "degree", field: "field", startDate: "end", endDate: "end" } as Record<string, string>)[sub ?? ""];
      return f ? `pf-edu-${r}-${f}` : `pf-edu-${r}-school`;
    }
    case "skills": {
      if (head === "skills") return "pf-skills";
      if (head !== "certificates") return null;
      const r = row("certificates");
      return r === null ? "pf-cert-add" : `pf-cert-${r}-${["name", "issuer", "date", "url"].includes(sub ?? "") ? sub : "name"}`;
    }
    case "preferences":
      return ({ targetRoles: "pf-roles", targetField: "pf-field", minHourlyUsd: "pf-rate", hoursPerWeek: "pf-hours", timezones: "pf-tz", excludedPlatforms: "pf-excluded" } as Record<string, string>)[head ?? ""] ?? null;
    case "eligibility": {
      if (head === "country") return "pf-country";
      if (head === "languages") return "pf-lang-add";
      if (head === "paymentMethods") return "pf-payment";
      if (head !== "workAuth") return null;
      const r = row("workAuth");
      return r === null ? "pf-wa-add" : sub === "country" ? `pf-wa-${r}-country` : `pf-wa-${r}-status`;
    }
    case "links": {
      if (head !== "links") return null;
      const r = row("links");
      return r === null ? "pf-link-add" : sub === "type" ? `pf-link-${r}-type` : `pf-link-${r}-url`;
    }
  }
}

/** Month value for `<input type="month">`: only a valid YYYY-MM survives. */
export function monthOrNull(v: string): string | null {
  return YM.test(v) ? v : null;
}

/** Comma-separated text → trimmed, non-empty, unique (case-insensitive) items. */
export function splitList(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const v = part.trim();
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    out.push(v);
  }
  return out;
}

/** Target-role picker: at most MAX_TARGET_ROLES. */
export function toggleRole(roles: string[], slug: string): string[] {
  if (roles.includes(slug)) return roles.filter((r) => r !== slug);
  return roles.length >= MAX_TARGET_ROLES ? roles : [...roles, slug];
}
