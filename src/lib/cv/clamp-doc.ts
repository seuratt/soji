import { CV_DOC_LIMITS as L } from "./cv-limits";
import type { CvDoc } from "./render";

const cut = (s: unknown, n: number) => (typeof s === "string" ? s.trim().slice(0, n) : "");

/**
 * A parsed CV cut to the schema's limits (src/lib/cv/schema.ts improvedCv), so a long uploaded CV opens in the CV Studio
 * instead of being refused: extra roles, points and skills are dropped, long text is cut. Nothing is invented.
 */
export function clampDoc(d: CvDoc): CvDoc {
  return {
    headline: cut(d.headline, L.headline),
    summary: cut(d.summary, L.summary),
    experience: (d.experience ?? []).slice(0, L.roles).map((e) => ({
      company: cut(e.company, 120),
      title: cut(e.title, 120),
      start: cut(e.start, 20),
      end: cut(e.end, 20),
      ...(e.location ? { location: cut(e.location, 80) } : {}),
      bullets: (e.bullets ?? []).map((b) => cut(b, L.bulletLength)).filter(Boolean).slice(0, L.bullets),
    })),
    education: (d.education ?? []).slice(0, 8).map((e) => ({ institution: cut(e.institution, 140), degree: cut(e.degree, 140), ...(e.year ? { year: cut(e.year, 20) } : {}) })),
    skills: [...new Set((d.skills ?? []).map((x) => cut(x, L.skillLength)).filter(Boolean))].slice(0, L.skills),
    languages: (d.languages ?? []).slice(0, 8).map((l) => ({ language: cut(l.language, 40), level: cut(l.level, 40) })),
    certifications: (d.certifications ?? []).map((x) => cut(x, 140)).filter(Boolean).slice(0, 12),
    links: (d.links ?? []).map((x) => cut(x, 200)).filter(Boolean).slice(0, 6),
  };
}
