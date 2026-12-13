import type { AppLocale } from "./copy";
import { JOBS_COPY } from "./copy-jobs";
import { cvMessages } from "@/lib/cv/i18n";
import { matchReasonList } from "@/lib/cv/target";
import { WHY_MAX } from "./job-panel";
import { jobWhere } from "./job-row";
import { fitReasonTexts } from "./fit-text";
import { fitWhyTexts, notFitText } from "./fit-why";
import { languageName } from "@/lib/job-facets";
import { WIZARD_V2_COPY } from "./copy-wizard-v2";
import { visaRowText } from "./visa-text";
import type { SojiJob } from "./jobs-feed";
import { packFacets, type JobFacets } from "./job-filters";

/**
 * The texts of a Vagas row computed on the server (place, visa tag, "Porque te serve", why not a fit, notes), shared by the
 * page and the "Ver mais" actions so a row from a later page reads exactly like one of the first (02/12).
 */
export function withListTexts(jobs: SojiJob[], l: AppLocale, scored: boolean): SojiJob[] {
  const c = JOBS_COPY[l];
  const m = cvMessages(l);
  const intl = l === "pt" ? "pt-PT" : l === "es" ? "es-ES" : "en";
  // The site texts are written to be joined inline ("treino de IA · aberta a todo o mundo"); as list items they start upper case.
  const item = (x: string) => x.charAt(0).toLocaleUpperCase(intl) + x.slice(1);
  // APP-551: the parts of the profile that counted (profession or area, kind of work, skills, level), then the engine's factors.
  const wz = WIZARD_V2_COPY[l];
  const whyLabels = { areaLevels: wz.areas.levels, seniority: wz.seniority.options, roles: m.cv.wizard.roles as Record<string, string> };
  return jobs.map((j) => lighten({
    ...j,
    // 02/12: lighter rows (the browser restores the defaults, unpackFacets).
    ...(j.facets ? { facets: packFacets(j.facets) as JobFacets } : {}),
    where: jobWhere(j, l, { ...c.v2, hybrid: c.v2.bar.mode.hybrid }),
    visaText: visaRowText(j.visa, l),
    // QA I1: only a fit has "Porque te serve"; a scored role that is not a fit says why (level, kind, language).
    notFitText: scored ? notFitText(j.notFit, c.v2.panel, (code) => languageName(code, intl).toLowerCase()) : undefined,
    why: j.matched && (j.reason || j.fitParts) ? fitWhyTexts(j.fitParts, j.reason ? matchReasonList(m, j.reason, intl) : [], c.v2.panel, whyLabels, WHY_MAX).map(item) : undefined,
    // APP-546 B: why a role sits at the end or carries a note, from the wizard's "Onde e como" answers.
    fitText: scored ? fitReasonTexts(j.fit?.reasons, l, WIZARD_V2_COPY[l].reasons, c.v2.world) : undefined,
  }));
}

/** Keys the row reads as `== null` / falsy anyway: sent only when set (02/12, payload). */
const OPTIONAL = ["earlyUntil", "status", "reason", "salaryText", "fitParts", "scoreCap", "missingLangs", "notFit", "notFitText", "why", "fitText", "visaText", "typeRank", "avoided", "payLow", "levelGap", "sizeFit", "employmentTypes", "techId", "worldId", "visa", "fit", "elig", "score", "level", "teaserRank"] as const;
function lighten(j: SojiJob): SojiJob {
  const out = { ...j } as Record<string, unknown>;
  for (const k of OPTIONAL) {
    const v = out[k];
    if (v == null || v === false || (Array.isArray(v) && !v.length)) delete out[k];
  }
  // No salary, a fit with nothing to say and a place without its long form: the browser restores the defaults (jobs-client).
  const sal = out.salary as { min: number | null; max: number | null } | undefined;
  if (sal && sal.min == null && sal.max == null) delete out.salary;
  const fit = out.fit as { eligible: boolean; reasons: unknown[] } | undefined;
  if (fit && fit.eligible && !fit.reasons.length) delete out.fit;
  const where = out.where as { label: string; full: string | null } | undefined;
  if (where && where.full == null) out.where = { label: where.label } as never;
  const visa = out.visa as { sources?: unknown[]; country?: string | null } | undefined;
  if (visa) {
    const v: Record<string, unknown> = { ...visa };
    if (!visa.sources?.length) delete v.sources;
    if (visa.country == null) delete v.country;
    out.visa = v;
  }
  // The eligibility quote is the role's location most of the time: the panel falls back to it (job-panel.tsx).
  const e = out.elig as { excerpt?: string | null } | undefined;
  if (e && (!e.excerpt || e.excerpt === (j.location ?? "").trim().slice(0, 240))) {
    const { excerpt: _x, ...rest } = e as Record<string, unknown>;
    void _x;
    out.elig = rest;
  }
  return out as SojiJob;
}
