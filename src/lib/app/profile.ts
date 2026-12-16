import type { CvStructure } from "@/lib/cv/structure";
import { LANGUAGE_LEVELS } from "./profile-schema";
import type { CvDeduced } from "./cv-deduce";

/**
 * Turning a read CV into a profile draft, and profile completeness (APP-060/061). Pure, tested.
 * The draft is never saved by itself: the person confirms it (onboarding step 2 or "re-import" with a diff).
 */
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, janeiro: 1, enero: 1, ene: 1, janv: 1, janvier: 1, gen: 1, gennaio: 1, januar: 1, fevr: 2, fevrier: 2, febbraio: 2, februar: 2, avr: 4, avril: 4, aprile: 4, mag: 5, maggio: 5, juin: 6, giu: 6, giugno: 6, juni: 6, juil: 7, juillet: 7, lug: 7, luglio: 7, juli: 7, aout: 8, sett: 9, settembre: 9, ott: 10, ottobre: 10, okt: 10, oktober: 10, dicembre: 12, dezember: 12, decembre: 12, novembre: 11, octobre: 10, septembre: 9, mars: 3, marz: 3, feb: 2, february: 2, fev: 2, fevereiro: 2, febrero: 2, mar: 3, march: 3, marco: 3, março: 3, marzo: 3,
  apr: 4, april: 4, abr: 4, abril: 4, may: 5, mai: 5, maio: 5, mayo: 5, jun: 6, june: 6, junho: 6, junio: 6, jul: 7, july: 7, julho: 7, julio: 7,
  aug: 8, august: 8, ago: 8, agosto: 8, sep: 9, sept: 9, september: 9, set: 9, setembro: 9, septiembre: 9, oct: 10, october: 10, out: 10, outubro: 10, octubre: 10,
  nov: 11, november: 11, novembro: 11, noviembre: 11, dec: 12, december: 12, dez: 12, dezembro: 12, dic: 12, diciembre: 12,
};
const PRESENT = /^(present|current|now|today|atual|actual|atualmente|actualmente|presente|hoje|hoy|ahora|actualidad|heute|oggi|aujourd'hui)$/i;

/** "Mar 2021", "03/2021", "2021-03", "2021" → "2021-03" / "2021-01"; "present" → null + current. Unknown → null. */
export function toYearMonth(raw: string): { ym: string | null; present: boolean } {
  const v = raw.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "");
  if (!v) return { ym: null, present: false };
  if (PRESENT.test(v)) return { ym: null, present: true };
  let m = v.match(/^(\d{4})[-/](\d{1,2})$/);
  if (m) return { ym: fmt(+m[1]!, +m[2]!), present: false };
  m = v.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) return { ym: fmt(+m[2]!, +m[1]!), present: false };
  m = v.match(/^([a-z]+)\s+(?:de\s+)?(\d{4})$/);
  if (m && MONTHS[m[1]!]) return { ym: fmt(+m[2]!, MONTHS[m[1]!]!), present: false };
  m = v.match(/^(\d{4})$/);
  if (m) return { ym: fmt(+m[1]!, 1), present: false };
  return { ym: null, present: false };
}
const fmt = (y: number, mo: number) => (y >= 1950 && y <= 2100 && mo >= 1 && mo <= 12 ? `${y}-${String(mo).padStart(2, "0")}` : null);

const LANG_CODES: Record<string, string> = {
  english: "en", ingles: "en", inglés: "en", inglês: "en", portuguese: "pt", portugues: "pt", português: "pt", portugués: "pt", spanish: "es", espanhol: "es", español: "es", espanol: "es",
  french: "fr", frances: "fr", francês: "fr", francés: "fr", german: "de", alemao: "de", alemão: "de", alemán: "de", italian: "it", italiano: "it", hindi: "hi", chinese: "zh", mandarin: "zh", japanese: "ja", arabic: "ar", russian: "ru", dutch: "nl",
};

/** "Portuguese (native)", "English – C1", "Espanhol B2" → { code, level }. Unrecognised languages are dropped (the person adds them by hand). */
export function parseLanguage(raw: string): { code: string; level: (typeof LANGUAGE_LEVELS)[number] } | null {
  const v = raw.toLowerCase();
  const name = Object.keys(LANG_CODES).find((k) => new RegExp(`(^|[^a-zà-ú])${k}([^a-zà-ú]|$)`).test(v));
  if (!name) return null;
  const cefr = v.match(/\b([abc][12])\b/);
  const level = /native|nativ|mother|materna|bilingu/.test(v)
    ? "native"
    : cefr
      ? (cefr[1]!.toUpperCase() as (typeof LANGUAGE_LEVELS)[number])
      : /fluent|fluente|fluido|advanced|avançado|avanzado/.test(v)
        ? "C1"
        : /intermediate|intermédio|intermedio/.test(v)
          ? "B1"
          : /basic|básico|basico|elementary/.test(v)
            ? "A2"
            : "B2";
  return { code: LANG_CODES[name]!, level };
}

export type ProfileDraft = {
  headline: string;
  summary: string;
  experiences: { title: string; company: string; startDate: string | null; endDate: string | null; current: boolean; bullets: string[] }[];
  education: { school: string; degree: string; startDate: string | null; endDate: string | null }[];
  skills: string[];
  languages: { code: string; level: (typeof LANGUAGE_LEVELS)[number] }[];
  links: { type: "linkedin" | "github" | "portfolio" | "other"; url: string }[];
  confidence: CvStructure["confidence"];
  /** Profession, level, years and schooling read from the CV (server side, rules + ESCO). Saved only where the profile has no answer. */
  deduced?: CvDeduced;
};

const linkType = (u: string): ProfileDraft["links"][number]["type"] => (/linkedin\.com/i.test(u) ? "linkedin" : /github\.com/i.test(u) ? "github" : "portfolio");

export function structureToDraft(s: CvStructure): ProfileDraft {
  const langs = new Map<string, ProfileDraft["languages"][number]>();
  for (const l of s.languages) {
    const p = parseLanguage(l);
    if (p && !langs.has(p.code)) langs.set(p.code, p);
  }
  return {
    headline: s.headline.slice(0, 160),
    summary: s.summary.slice(0, 4000),
    experiences: s.experience.slice(0, 20).map((r) => {
      const start = toYearMonth(r.start);
      const end = toYearMonth(r.end);
      return { title: r.title.slice(0, 160) || "—", company: r.company.slice(0, 160), startDate: start.ym, endDate: end.ym, current: end.present, bullets: r.bullets.slice(0, 12).map((b) => b.slice(0, 400)) };
    }),
    education: s.education.slice(0, 10).map((e) => ({ school: (e.institution || e.degree).slice(0, 160), degree: e.institution ? e.degree.slice(0, 160) : "", startDate: null, endDate: toYearMonth(e.year).ym })),
    // Case-insensitive de-duplication, first spelling wins ("Python", "python " → "Python").
    skills: [...new Map(s.skills.map((x) => x.trim().slice(0, 80)).filter(Boolean).map((x) => [x.toLowerCase(), x] as const).reverse()).values()].reverse().slice(0, 60),
    languages: [...langs.values()],
    // CVs often write links without a scheme ("linkedin.com/in/x", "me.framer.website"): keep them as https.
    links: [...new Set(s.contact.links.map((u) => (/^https?:\/\//i.test(u) ? u : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u) ? `https://${u}` : "")).filter(Boolean))].slice(0, 10).map((url) => ({ type: linkType(url), url })),
    confidence: s.confidence,
  };
}

/** Profile completeness for the ring on the home page and the sidebar card. Weights follow what the matching engine needs most. */
export function completeness(p: {
  headline?: string | null;
  country?: string | null;
  targetRoles?: unknown;
  languages?: unknown;
  paymentMethods?: unknown;
  minHourlyUsd?: number | null;
  experiences: number;
  skills: number;
  education: number;
  links?: unknown;
}): number {
  const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v != null && v !== "");
  const parts: [boolean, number][] = [
    [has(p.targetRoles), 20],
    [p.experiences > 0, 20],
    [has(p.country), 10],
    [has(p.languages), 10],
    [p.skills >= 3, 10],
    [has(p.headline), 8],
    [has(p.paymentMethods), 8],
    [p.minHourlyUsd != null, 6],
    [p.education > 0, 4],
    [has(p.links), 4],
  ];
  return parts.reduce((s, [ok, w]) => s + (ok ? w : 0), 0);
}

export type CvGap = "experience" | "bullets" | "summary" | "skills" | "education";

/**
 * What a CV made from the profile would miss (Pedro 2026-12-14): no experience, roles without a single bullet, no headline
 * or summary, fewer than 3 skills, no education. Empty: the profile is ready to be a CV. Pure.
 */
export function cvGaps(p: { headline?: string | null; summary?: string | null; experiences: number[]; skills: number; education: number }): CvGap[] {
  const out: CvGap[] = [];
  if (!p.experiences.length) out.push("experience");
  else if (p.experiences.some((n) => n === 0)) out.push("bullets");
  if (!p.headline?.trim() && !p.summary?.trim()) out.push("summary");
  if (p.skills < 3) out.push("skills");
  if (p.education < 1) out.push("education");
  return out;
}
