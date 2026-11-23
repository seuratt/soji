import { parseWizard, type WizardState } from "./wizard";
import type { CvStructure } from "./structure";
import type { CvDoc } from "./render";
import { structureToDoc, toPdfOrder } from "./structure-doc";
import type { PdfTemplate } from "./pdf";
import { fold } from "./rules";

/** Which parts of the reviewed CV the customer took over their own version. Everything else stays as they built it. */
export type WizardPicks = { headline?: boolean; summary?: boolean; skills?: boolean; roles?: Record<string, boolean> };

export function cleanPicks(raw: unknown): WizardPicks {
  const r = (raw ?? {}) as WizardPicks;
  const roles: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(r.roles ?? {})) if (/^\d{1,2}$/.test(k) && typeof v === "boolean") roles[k] = v;
  return { headline: r.headline === true, summary: r.summary === true, skills: r.skills === true, roles };
}

/** The CV the person built in the guided flow, as the document for the PDF, or null when the request did not go through it. */
export function wizardParts(row: { wizard: unknown; reportLocale: string }) {
  const w: WizardState = parseWizard(row.wizard, (["en", "pt", "es"].includes(row.reportLocale) ? row.reportLocale : "en") as "en" | "pt" | "es");
  if (!w.structure || !w.confirmed) return null;
  return { structure: w.structure, order: toPdfOrder(w.order), template: (w.template ?? "classic") as PdfTemplate };
}

const words = (s: string) => new Set(fold(s).split(/[^a-z0-9]+/).filter((x) => x.length > 2));

/** The reviewed role that is the same job as the customer's: same company, or nearly the same title. -1 when none. */
export function matchRole(mine: CvStructure["experience"][number], reviewed: CvDoc["experience"]): number {
  const company = fold(mine.company).replace(/[^a-z0-9]/g, "");
  const byCompany = company ? reviewed.findIndex((r) => fold(r.company).replace(/[^a-z0-9]/g, "") === company) : -1;
  if (byCompany >= 0) return byCompany;
  const a = words(mine.title);
  if (a.size === 0) return -1;
  return reviewed.findIndex((r) => {
    const b = words(r.title);
    const same = [...a].filter((x) => b.has(x)).length;
    return same / Math.max(a.size, b.size) >= 0.75 && String(r.start).slice(-4) === String(mine.start).slice(-4);
  });
}

/** The customer's CV with the parts they accepted from the review. Names, dates, companies and order always stay theirs. */
export function mergeWithReview(mine: CvStructure, reviewed: CvDoc, picks: WizardPicks): CvStructure {
  return {
    ...mine,
    headline: picks.headline && reviewed.headline ? reviewed.headline : mine.headline,
    summary: picks.summary && reviewed.summary ? reviewed.summary : mine.summary,
    skills: picks.skills && reviewed.skills.length ? reviewed.skills : mine.skills,
    experience: mine.experience.map((r, i) => {
      const j = picks.roles?.[String(i)] ? matchRole(r, reviewed.experience) : -1;
      return j >= 0 && reviewed.experience[j].bullets.length ? { ...r, bullets: reviewed.experience[j].bullets } : r;
    }),
  };
}

export function wizardPdfInput(row: { wizard: unknown; reportLocale: string }, reviewed: CvDoc | null, picks: WizardPicks | null, version: "mine" | "merged") {
  const parts = wizardParts(row);
  if (!parts) return null;
  const structure = version === "merged" && reviewed ? mergeWithReview(parts.structure, reviewed, picks ?? {}) : parts.structure;
  const { doc, contact } = structureToDoc(structure);
  return { doc, contact, order: parts.order, template: parts.template };
}
