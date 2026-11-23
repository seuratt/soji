import { TARGET_FIELDS, type TargetField } from "./constants";
import { PDF_TEMPLATES, type PdfTemplate } from "./pdf";
import { parseCvStructure, type CvStructure } from "./structure";
import { fold } from "./rules";
import { ROLE_TYPES, WORLDWIDE } from "./constants";
import { isCountry } from "./countries";
import { suggestRoles } from "./role-suggest";
import { WORKPLACES, type Workplace } from "./market/types";
import { parsePrefs, type CvPrefs } from "./prefs";

export const WIZARD_STEPS = ["score", "role", "where", "template", "confirm", "summary", "dates", "experience", "contact", "skills", "done"] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
export type WizardRole = { title: string; source: "cv" | "esco" | "custom"; /** ESCO occupation, when the role came from the classification: its skills feed the skills step. */ uri?: string };
export type WizardLang = "en" | "pt" | "es";

/** Where the guided flow is for one request, saved on the request so the person can leave and come back by the link. */
export type WizardState = {
  step: WizardStep;
  /** The first one is the main role: the CV is tailored to it. At most three. */
  roles: WizardRole[];
  where: { kind: "remote" | "country"; countries: string[]; city: string };
  language: WizardLang;
  template: PdfTemplate | null;
  /** The CV as read by rules, then as the person confirmed it. */
  structure: CvStructure | null;
  confirmed: boolean;
  /** Order of the sections in the CV; empty means the default order. */
  order: string[];
  /** Fix steps already seen (done or skipped). */
  fixed: string[];
  /** Market Match: the kinds of workplace to look for, chosen after paying (remote by default). */
  jobTypes: Workplace[];
  jobTypesChosen: boolean;
};

export const ESCO_URI = /^http:\/\/data\.europa\.eu\/esco\/occupation\/[0-9a-f-]{36}$/;
const clip = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001F<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export function emptyWizard(language: WizardLang = "en"): WizardState {
  return { step: "score", roles: [], where: { kind: "remote", countries: [], city: "" }, language, template: null, structure: null, confirmed: false, order: [], fixed: [], jobTypes: ["remote"], jobTypesChosen: false };
}

/** Reads a stored wizard state, dropping anything that is not valid. Never throws. */
export function parseWizard(raw: unknown, language: WizardLang = "en"): WizardState {
  const base = emptyWizard(language);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<WizardState>;
  const step = (WIZARD_STEPS as readonly string[]).includes(String(r.step)) ? (r.step as WizardStep) : base.step;
  const roles = (Array.isArray(r.roles) ? r.roles : [])
    .map((x) => {
      const uri = String((x as WizardRole)?.uri ?? "");
      return { title: clip((x as WizardRole)?.title, 80), source: (["cv", "esco", "custom"] as const).includes((x as WizardRole)?.source) ? (x as WizardRole).source : ("custom" as const), ...(ESCO_URI.test(uri) ? { uri } : {}) };
    })
    .filter((x) => x.title)
    .slice(0, 3);
  const w = (r.where ?? {}) as Partial<WizardState["where"]>;
  const countries = (Array.isArray(w.countries) ? w.countries : []).map((c) => String(c).toUpperCase()).filter((c) => isCountry(c)).slice(0, 5);
  return {
    step,
    roles,
    where: { kind: w.kind === "country" ? "country" : "remote", countries, city: clip(w.city, 60) },
    language: (["en", "pt", "es"] as const).includes(r.language as WizardLang) ? (r.language as WizardLang) : language,
    template: (PDF_TEMPLATES as string[]).includes(String(r.template)) ? (r.template as PdfTemplate) : null,
    structure: r.structure && typeof r.structure === "object" ? cleanStructure(r.structure as CvStructure) : null,
    confirmed: r.confirmed === true,
    order: (Array.isArray(r.order) ? r.order : []).map(String).filter((k) => ["summary", "experience", "education", "skills", "languages"].includes(k)).slice(0, 5),
    jobTypes: ((Array.isArray(r.jobTypes) ? r.jobTypes : []).filter((k): k is Workplace => (WORKPLACES as readonly string[]).includes(String(k))).slice(0, 3).length ? (r.jobTypes as Workplace[]).filter((k) => (WORKPLACES as readonly string[]).includes(String(k))).slice(0, 3) : ["remote"]) as Workplace[],
    jobTypesChosen: r.jobTypesChosen === true,
    fixed: (Array.isArray(r.fixed) ? r.fixed : []).map(String).filter((k) => /^[a-z]{2,20}$/.test(k)).slice(0, 10),
  };
}

/** The confirmed CV: plain text everywhere, bounded lengths, no markup. */
export function cleanStructure(s: Partial<CvStructure>): CvStructure {
  const list = (v: unknown, n: number, each: number) => (Array.isArray(v) ? v.slice(0, n).map((x) => clip(x, each)).filter(Boolean) : []);
  return {
    name: clip(s.name, 80),
    contact: { email: clip(s.contact?.email, 120), phone: clip(s.contact?.phone, 30), location: clip(s.contact?.location, 80), links: list(s.contact?.links, 6, 200) },
    headline: clip(s.headline, 120),
    summary: clip(s.summary, 700),
    experience: (Array.isArray(s.experience) ? s.experience : []).slice(0, 12).map((r) => ({
      title: clip(r?.title, 120),
      company: clip(r?.company, 120),
      start: clip(r?.start, 20),
      end: clip(r?.end, 20),
      bullets: list(r?.bullets, 12, 400),
    })),
    education: (Array.isArray(s.education) ? s.education : []).slice(0, 8).map((e) => ({ degree: clip(e?.degree, 140), institution: clip(e?.institution, 140), year: clip(e?.year, 20) })),
    skills: list(s.skills, 40, 50),
    languages: list(s.languages, 10, 50),
    confidence: s.confidence === "high" || s.confidence === "medium" ? s.confidence : "low",
  };
}

/** The area the rule checker should assume for a role title: it decides which evidence and links matter. Unknown titles stay general. */
const FIELD_WORDS: [TargetField, string[]][] = [
  ["healthcare", ["nurse", "enfermeir", "doctor", "physician", "medic", "pharmac", "clinical", "therapist", "dentist", "health", "saude"]],
  ["legal", ["lawyer", "attorney", "advogad", "abogad", "legal", "paralegal", "compliance", "juridic"]],
  ["finance_accounting", ["account", "contab", "finance", "financ", "auditor", "bookkeep", "tax", "controller", "banker"]],
  ["software_engineering", ["software", "developer", "programador", "engineer", "devops", "frontend", "backend", "fullstack", "web developer"]],
  ["data_science_ml", ["data scien", "machine learning", "analyst", "analista", "data engineer", "statistic", "bi "]],
  ["stem_science", ["scientist", "researcher", "physicist", "chemist", "biolog", "investigador", "laborator"]],
  ["languages_translation", ["translat", "interpret", "linguist", "tradutor", "traduct"]],
  ["writing_editing", ["writer", "editor", "copywrit", "journalis", "redator", "content"]],
  ["education", ["teacher", "professor", "tutor", "lecturer", "educat", "docente", "maestr"]],
  ["customer_support", ["support", "customer service", "help desk", "atendimento", "soporte", "call center"]],
  ["creative_media", ["designer", "design", "art director", "illustrat", "photograph", "video", "motion", "ux", "creative", "brand"]],
];
export function fieldForTitle(title: string): TargetField {
  const t = ` ${fold(title)} `;
  for (const [field, words] of FIELD_WORDS) if (words.some((w) => t.includes(w))) return field;
  return "other_expert";
}
export const isFieldValue = (v: string): v is TargetField => (TARGET_FIELDS as readonly string[]).includes(v);

/** Role suggestions drawn from the CV itself: the titles it already has, then the role types its words point at. */
export function cvRoleSuggestions(structure: CvStructure | null): WizardRole[] {
  const seen = new Set<string>();
  const out: WizardRole[] = [];
  const add = (title: string, source: WizardRole["source"]) => {
    const t = clip(title, 80);
    const key = fold(t);
    if (t.length >= 3 && !seen.has(key)) {
      seen.add(key);
      out.push({ title: t, source });
    }
  };
  for (const r of structure?.experience ?? []) add(r.title, "cv");
  if (structure?.headline) for (const part of structure.headline.split(/\s+[|·—–/&]\s+|,\s+/)) if (part.split(/\s+/).length <= 5) add(part, "cv");
  return out.slice(0, 5);
}

/** The older matching and Market Match work from these answers: build them from the wizard when they are complete, otherwise leave them out. */
export function prefsFromWizard(w: WizardState, text: string | null, existing: CvPrefs | null): CvPrefs | null {
  if (w.roles.length === 0) return existing;
  const countries = w.where.kind === "remote" && w.where.countries.length === 0 ? [WORLDWIDE] : w.where.countries;
  if (countries.length === 0) return existing;
  const roleTypes = [...new Set(w.roles.flatMap((r) => suggestRoles(r.title, [], ROLE_TYPES, 3, 1)))].slice(0, 3);
  const fallback = existing?.roleTypes?.length ? existing.roleTypes : suggestRoles(text, [], ROLE_TYPES, 3);
  return parsePrefs({ ...(existing ?? {}), goal: existing?.goal ?? "both", roleTypes: roleTypes.length ? roleTypes : fallback, countries });
}

export { parseCvStructure };
