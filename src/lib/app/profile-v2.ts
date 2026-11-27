import type { ProfileData } from "@/components/app/profile-editor";
import { MAX_TARGET_ROLES } from "./profile-schema";

export type { ProfileData } from "@/components/app/profile-editor";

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

export type FieldErrorKey = "required" | "endBeforeStart" | "url" | "date" | "rate" | "hours" | "status";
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

export function validateExperience(items: Exp[]): FieldErrors {
  const e: FieldErrors = {};
  items.forEach((x, i) => {
    if (!x.title.trim() && filled(x.company, x.startDate, x.endDate, x.bullets.join(""))) e[`pf-exp-${i}-title`] = "required";
    if (x.startDate && x.endDate && !x.current && x.endDate < x.startDate) e[`pf-exp-${i}-end`] = "endBeforeStart";
  });
  return e;
}

export function validateEducation(items: Edu[]): FieldErrors {
  const e: FieldErrors = {};
  items.forEach((x, i) => {
    if (!x.school.trim() && filled(x.degree, x.field, x.endDate)) e[`pf-edu-${i}-school`] = "required";
  });
  return e;
}

export function validateCertificates(items: Cert[]): FieldErrors {
  const e: FieldErrors = {};
  items.forEach((x, i) => {
    if (x.academy) return;
    if (!x.name.trim() && filled(x.issuer, x.date, x.url)) e[`pf-cert-${i}-name`] = "required";
    if (x.date.trim() && !CERT_DATE.test(x.date.trim())) e[`pf-cert-${i}-date`] = "date";
    if (x.url.trim() && !isHttpUrl(x.url)) e[`pf-cert-${i}-url`] = "url";
  });
  return e;
}

export function validateLinks(items: { type: string; url: string }[]): FieldErrors {
  const e: FieldErrors = {};
  items.forEach((x, i) => {
    if (x.url.trim() && !isHttpUrl(x.url)) e[`pf-link-${i}-url`] = "url";
  });
  return e;
}

export function validatePreferences(p: { rate: string; hours: string }): FieldErrors {
  const e: FieldErrors = {};
  const rate = parseWhole(p.rate);
  if (rate !== null && (Number.isNaN(rate) || rate > 1000)) e["pf-rate"] = "rate";
  const hours = parseWhole(p.hours);
  if (hours !== null && (Number.isNaN(hours) || hours < 1 || hours > 80)) e["pf-hours"] = "hours";
  return e;
}

export function validateWorkAuth(items: { country: string; status: string }[]): FieldErrors {
  const e: FieldErrors = {};
  items.forEach((x, i) => {
    if (x.country && !x.status.trim()) e[`pf-wa-${i}-status`] = "status";
  });
  return e;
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
