import { z } from "zod";
import type { AppSettings } from "@/lib/app/settings";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { ROLE_TYPES } from "@/lib/cv/constants";
import { WORKPLACES } from "@/lib/jobs/workplaces";
import { areaRoleSlugs } from "@/lib/app/profile-profession";
import { EDUCATION, EXPERIENCE, SENIORITY, MAX_TITLES, TITLE_MAX_LEN } from "@/lib/app/profile-wizard";
import { PROFESSION_MAX_LEN } from "@/lib/app/profile-profession";

/**
 * SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (Pedro, 25 decisions + implementation poll 16/12). Pure rules shared by the wizard page,
 * its actions and the tests: the switch, the draft the browser keeps (30 days, never the file), its validation, the
 * answers → engine profile, the rule summary and the quick questions' suggestions.
 */

/** off · preview (the page works by its URL; the site's "Começar" links stay) · on (every start link opens the wizard). */
export function cvFirstOn(settings: Pick<AppSettings, "cvFirst">, opts: { env?: string; query?: string | null } = {}): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "on" || opts.query === "off")) return opts.query === "on";
  if (env === "development" && process.env.SOJI_DEV_CV_FIRST === "on") return true;
  return settings.cvFirst === "on" || settings.cvFirst === "preview";
}
/** The site's start links point at the wizard only when the switch is fully on (decision 17). */
export const cvFirstLinks = (settings: Pick<AppSettings, "cvFirst">, env = process.env.NODE_ENV) =>
  settings.cvFirst === "on" || (env === "development" && process.env.SOJI_DEV_CV_FIRST === "on");

/** Draft kept in the browser (localStorage), 30 days (decision 14). */
export const DRAFT_KEY = "soji:cv-first";
export const DRAFT_TTL_MS = 30 * 86_400_000;
export const COUNTRIES_MAX = 6;
export const QUIZ_SKILLS_MAX = 5;
export const QUIZ_YEARS = ["lt1", "y1_3", "y3_5", "y5p"] as const;
export type QuizYears = (typeof QUIZ_YEARS)[number];

const str = (max: number) => z.string().max(max).transform((s) => s.replace(/\s+/g, " ").trim());
const ym = z.string().regex(/^\d{4}-\d{2}$/).nullable();

/** What the browser sends for matching and for the offered message: the CV's facts, never the person's name or contact. */
export const cvFirstProfileSchema = z.object({
  headline: str(160).default(""),
  summary: z.string().max(4000).default(""),
  country: z.string().length(2).toUpperCase().refine((c) => (COUNTRY_CODES as readonly string[]).includes(c)).nullable().default(null),
  languages: z.array(z.object({ code: z.string().min(2).max(3), level: z.string().max(8) })).max(12).default([]),
  experiences: z
    .array(z.object({ title: str(160), company: str(160).default(""), startDate: ym.default(null), endDate: ym.default(null), current: z.boolean().default(false), bullets: z.array(str(400)).max(12).default([]) }))
    .max(20)
    .default([]),
  education: z.array(z.object({ school: str(160), degree: str(160).default("") })).max(10).default([]),
  skills: z.array(str(80)).max(60).default([]),
  profession: str(PROFESSION_MAX_LEN).nullable().default(null),
  professionEsco: z.string().max(40).nullable().default(null),
  seniority: z.enum(SENIORITY).nullable().default(null),
  experience: z.enum(EXPERIENCE).nullable().default(null),
  educationLevel: z.enum(EDUCATION).nullable().default(null),
  targetTitles: z.array(str(TITLE_MAX_LEN)).max(MAX_TITLES).default([]),
});
export type CvFirstProfile = z.infer<typeof cvFirstProfileSchema>;

/** The 3 quick questions (decisions 4–6): all optional. `anyRemote` = "Qualquer país em remoto". */
export const cvFirstAnswersSchema = z.object({
  roles: z.array(z.enum(ROLE_TYPES)).max(ROLE_TYPES.length).default([]),
  workplaces: z.array(z.enum(WORKPLACES)).max(WORKPLACES.length).default([]),
  countries: z.array(z.string().length(2).toUpperCase().refine((c) => (COUNTRY_CODES as readonly string[]).includes(c))).max(COUNTRIES_MAX).default([]),
  anyRemote: z.boolean().default(false),
});
export type CvFirstAnswers = z.infer<typeof cvFirstAnswersSchema>;

export type CvFirstDraft = {
  v: 1;
  savedAt: number;
  /** "cv" (file or text), "quiz" (no CV), "studio" (made in the public CV Studio). */
  from: "cv" | "quiz" | "studio";
  profile: CvFirstProfile;
  answers: CvFirstAnswers | null;
  /** Pre-filled at the end (decision 15): the name and the e-mail read from the CV, editable. */
  name: string;
  email: string;
  /** The job the person came from (job page "Começar"), shown first with its match %. */
  origin: string | null;
  offerId: string | null;
  /** The jobs of the result (slugs), opened free after the account (decision 16). */
  shown: string[];
};

export const draftFresh = (d: { savedAt?: unknown } | null | undefined, now = Date.now()) => !!d && typeof d.savedAt === "number" && now - d.savedAt < DRAFT_TTL_MS;

/** Months of the roles, overlaps once (same rule as cv-deduce `workMonths`, on "YYYY-MM"). */
export function profileMonths(p: Pick<CvFirstProfile, "experiences">, now: Date): number | null {
  const at = (s: string | null) => (s && /^\d{4}-\d{2}$/.test(s) ? Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1 : null);
  const nowYm = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const spans = p.experiences
    .map((r) => {
      const s = at(r.startDate);
      if (s === null) return null;
      const e = r.current ? nowYm : (at(r.endDate) ?? s);
      return [s, Math.max(s, Math.min(e, nowYm))] as const;
    })
    .filter((x): x is readonly [number, number] => !!x)
    .sort((a, b) => a[0] - b[0]);
  if (!spans.length) return null;
  let total = 0;
  let [cs, ce] = spans[0];
  for (const [s, e] of spans.slice(1)) {
    if (s <= ce + 1) ce = Math.max(ce, e);
    else {
      total += ce - cs + 1;
      [cs, ce] = [s, e];
    }
  }
  return total + (ce - cs + 1);
}

/** "Product Designer · cerca de 4 anos" (decision 8: rules, no AI). Null when the CV has no role. */
export function ruleSummary(p: CvFirstProfile, now: Date, words: { about: string; years: string; year: string; lessYear: string }): string | null {
  const cur = p.experiences.find((e) => e.current) ?? p.experiences[0];
  // A "Group: item" line (a Europass skills group such as "Front-end: HTML5") is not a role (2026-12-17, a tester's CV).
  const labelled = (x: string | null | undefined) => !x || /^[\p{L}&/ -]{2,40}:\s/u.test(x.trim());
  const role = [p.profession, cur?.title, p.targetTitles[0], p.headline.split(/[|·•—–,]/)[0]?.trim()].find((x) => !labelled(x))?.trim() || "";
  if (!role) return null;
  const m = profileMonths(p, now);
  if (m === null) return role;
  const y = Math.floor(m / 12);
  const span = y < 1 ? words.lessYear : `${words.about} ${y} ${y === 1 ? words.year : words.years}`;
  return `${role} · ${span}`;
}

/** Areas suggested for the first question: from the profession, the titles and the newest roles (decision 5). */
export function suggestedRoles(p: Pick<CvFirstProfile, "profession" | "targetTitles" | "headline" | "experiences" | "skills">): string[] {
  const texts = [p.profession, ...p.targetTitles, p.headline, ...p.experiences.slice(0, 2).map((e) => e.title)];
  return [...new Set(areaRoleSlugs(texts))].slice(0, 4);
}

const NAMES = (() => {
  const out: [string, string][] = [];
  const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const l of ["en", "pt", "es"]) {
    const dn = new Intl.DisplayNames([l], { type: "region" });
    for (const c of COUNTRY_CODES) {
      const n = dn.of(c);
      if (n && n !== c) out.push([fold(n), c]);
    }
  }
  out.push(["uk", "GB"], ["usa", "US"], ["u.s.", "US"], ["england", "GB"], ["scotland", "GB"]);
  return out.sort((a, b) => b[0].length - a[0].length);
})();

/** The country a CV's location line names ("Lisboa, Portugal" → PT), or null. */
export function countryOfText(text: string | null | undefined): string | null {
  if (!text) return null;
  const f = ` ${text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z. ]+/g, " ")} `;
  for (const [n, c] of NAMES) if (f.includes(` ${n} `)) return c;
  return null;
}

/** The quiz path ("Não tenho CV", decision 3): a role, years, up to 5 skills → the same profile shape. */
export function quizProfile(q: { role: string; years: QuizYears | null; skills: string[] }, now: Date): CvFirstProfile {
  const role = q.role.replace(/\s+/g, " ").trim().slice(0, PROFESSION_MAX_LEN);
  const months = q.years === "y5p" ? 72 : q.years === "y3_5" ? 48 : q.years === "y1_3" ? 24 : q.years === "lt1" ? 6 : null;
  const startYm = months === null ? null : (() => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  })();
  return cvFirstProfileSchema.parse({
    headline: role,
    profession: role || null,
    targetTitles: role ? [role.slice(0, TITLE_MAX_LEN)] : [],
    experiences: role && startYm ? [{ title: role, company: "", startDate: startYm, endDate: null, current: true, bullets: [] }] : [],
    experience: q.years,
    skills: [...new Set(q.skills.map((s) => s.trim()).filter(Boolean))].slice(0, QUIZ_SKILLS_MAX),
  });
}

const SITE_LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"] as const;
/** The site language a "Começar" click came from: the referring page's path prefix, else the locale cookie, else the App's. */
export function siteLocaleOf(referer: string | null | undefined, cookie: string | null | undefined, fallback: string, host?: string | null): string {
  try {
    const u = referer ? new URL(referer) : null;
    const seg = u ? (u.pathname.split("/")[1] ?? "") : "";
    if ((SITE_LOCALES as readonly string[]).includes(seg)) return seg;
    if (u && host && u.host === host) return "en";
  } catch {
    /* bad referer: fall through */
  }
  return cookie && (SITE_LOCALES as readonly string[]).includes(cookie) ? cookie : fallback;
}
