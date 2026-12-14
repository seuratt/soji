import type { FlagView } from "@/lib/app/ai/flags";
import type { AiChange } from "@/lib/app/ai/changes";
import type { Contact, CvDoc } from "@/lib/cv/render";
import type { CvSectionKey, CvTemplate } from "@/lib/cv/cv-options";

/**
 * CV versions as the pages show them (APP-063, spec CV IA 2026-11-12; v2 list APP-530). Shared by the v1 CVs page
 * (`cv-versions.tsx`) and the Perfil v2 list (`v2/screens/profile/cv-list.tsx`); loaded on the server by
 * `loadCvVersions` (`cv-rows-load.ts`).
 */
export type CvSource = "BASE" | "MANUAL" | "MM_WEEKLY" | "AI_REVIEW" | "AI_LANG" | "AI_JOB";
export type CvChange = { field: string; role?: number; bullet?: number; before: string; after: string; why: string };
export type VersionRow = {
  id: string;
  label: string;
  source: CvSource;
  updatedAt: string;
  doc: CvDoc;
  locale: string;
  template: string;
  score: number | null;
  parentScore: number | null;
  parentLabel: string | null;
  usedIn: number;
  job: { title: string; company: string | null } | null;
  /** The AI review may start from this version (not versions prepared for one job). */
  reviewable: boolean;
  /** Latest AI request made from this version, while it is in progress or after it failed. */
  ai: { status: "QUEUED" | "CLAIMED" | "FAILED"; kind: "REVIEW" | "LANGUAGE" | "CREATE" } | null;
  /** What the AI changed (AI versions only). `redactions` (R3-M4): contact details removed from the text sent to the AI. */
  report: { changes: CvChange[]; notes: string[]; redactions?: number; flags?: { text: string; reason: "unknown_name" | "unknown_org" }[] } | null;
  /** Saved section order (null = default). */
  sectionOrder: string[] | null;
  /** CV Studio: this CV's own contact block (null = account name + e-mail). */
  contact?: Contact | null;
  /** CV Studio: picked accent colour key (null = the model's own). */
  accent?: string | null;
  /** APP-557/558: the AI changes of this version, one per field, with the person's accept/decline (AI_REVIEW, AI_JOB). */
  review?: { changes: AiChange[]; declined: string[]; edited: string[]; mode: "field" | "whole"; useSource: boolean; sourceVersionId: string; noScore: boolean } | null;
  /** APP-558 (A6): 3–5 questions for real numbers (rules on the improved CV, or the AI's own after "Criar o meu CV"). */
  questions?: { id: string; question: string; bullet: string | null }[];
  /** APP-558 (A5): written by the AI from the guided answers ("Criar o meu CV"). */
  created?: boolean;
  /** …and not edited since it arrived (the "O teu CV está pronto · Abrir no editor" note shows until then). */
  createdFresh?: boolean;
  /** APP-558 · names to confirm in the AI's text of this version (CREATE), with the person's confirmations. */
  flags?: FlagView[];
  /** The verifier could not check what the AI wrote: a gentle line. */
  notVerified?: boolean;
};
export type AiState = {
  /** Paid or trial: the AI actions are shown (switched off in the trial). */
  visible: boolean;
  /** `cv_ai_enabled` flag. */
  enabled: boolean;
  /** Fully paid: may ask. */
  can: boolean;
  trialBlocked: boolean;
  quotaLeft: number;
  /** APP-559: size of the one AI pool (10 a week on Pro, 1 in the free week). */
  quotaLimit: number;
  consented: boolean;
  /** Codex provider · the switch "ai_codex_consent" is on: the CV-AI consent dialog names Anthropic and OpenAI. */
  codexConsent?: boolean;
  /** R4-M1 · the version of the CV-AI consent text this state shows (sent back when the person agrees). */
  consentVersion?: string;
  /** R4-L4 · "Criar o meu CV" stores the JOB-PREP consent: whether it is given and the version of the text shown. */
  prepConsented?: boolean;
  prepConsentVersion?: string;
  /** APP-558 (A5): "Criar o meu CV" in progress or failed (its own row only appears when it is ready). */
  creating?: { status: "QUEUED" | "CLAIMED" | "FAILED"; error: string | null } | null;
  /** APP-559: the monthly AI cap is reached (requests are refused; nothing is spent). */
  paused?: boolean;
  /** Lead 7: the free week (its one preparation pays for any AI kind). */
  trial?: boolean;
  /** An uploaded CV file exists (Perfil › CV importado). */
  hasFile?: boolean;
};

/** What the CV editor saves (label, wording, template, section order). */
export type CvEditorInput = { label: string; doc: CvDoc; template: CvTemplate; sectionOrder: CvSectionKey[]; contact?: Contact };

export const isAiSource = (s: CvSource) => s === "AI_REVIEW" || s === "AI_LANG";
export const MAX_CV_VERSIONS = 20;

/**
 * Why "Melhorar com IA" / "Traduzir" can't run for this version, in the order the person can do something about it
 * (same order as the v1 page). `null` = it can run. v2 never greys the action out: selecting it explains the reason
 * (and `trial` offers the plan page).
 */
export type CvAiBlock = "trial" | "free" | "soon" | "not_reviewable" | "quota" | "busy";
export function cvAiBlock(ai: AiState, v: Pick<VersionRow, "reviewable" | "ai">): CvAiBlock | null {
  if (ai.trialBlocked) return "trial";
  if (!ai.can) return "free";
  if (!ai.enabled) return "soon";
  if (v.ai && v.ai.status !== "FAILED") return "busy";
  if (!v.reviewable) return "not_reviewable";
  if (ai.quotaLeft <= 0) return "quota";
  return null;
}

/**
 * Versions prepared for one job were saved as "Market Match · {job}" (weekly service). v2 never shows that name: the
 * prefix reads as the v2 source label ("Preparado com IA · {job}"). Display only; the stored label is untouched until
 * the person renames or edits the version.
 */
export function cvDisplayLabel(label: string, preparedLabel: string): string {
  return label.replace(/^\s*market\s*match\s*(·|-|:)?\s*/i, `${preparedLabel} · `).replace(/ · $/, "");
}

/**
 * Name of a duplicate: "Nome (2)", then "Nome (3)"… — the next free number among the account's names (APP-530 QA M4),
 * never "Nome (2) (2)". Capped at 80 characters (the column), keeping the suffix.
 */
export function nextCopyLabel(label: string, existing: readonly string[]): string {
  const base = label.replace(/\s*\((\d+)\)\s*$/, "").trim() || label.trim();
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${esc}(?:\\s*\\((\\d+)\\))?$`);
  let max = 1;
  for (const name of existing) {
    const m = re.exec(name.trim());
    if (m) max = Math.max(max, m[1] ? Number(m[1]) : 1);
  }
  const suffix = ` (${max + 1})`;
  return base.slice(0, 80 - suffix.length) + suffix;
}
