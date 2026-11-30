/**
 * "Candidatar" flow (APP-552): pure rules, no React, tested in apply-flow.test.ts.
 *
 * The person picks a CV (one tailored by the AI for the role, or one they already have), reviews it, and the flow ends
 * at the listing (or their own e-mail app): SOJI never submits an application. When they come back, the panel asks
 * "Já te candidataste?" once; "Ainda não" leaves a task in Hoje 2 days later, once per role.
 */
import type { CanApply } from "./eligibility";
import type { PrepInput, PanelData } from "./job-panel";

/** The AI option inside the dialog ("CV personalizado para esta vaga"). Only `ok`, `check` and `retry` can be chosen. */
export type AiOptionKind =
  /** Eligible, quota left. */
  | "ok"
  /** Can prepare, but the ad asks to check something first. */
  | "check"
  /** The last preparation failed (did not count): prepare again. */
  | "retry"
  /** The ad rules the person out: no AI spent on it (the person can still apply with their own CV). */
  | "no"
  /** No preparations left this week (or in the free week). */
  | "quota"
  /** Free plan, free week never used: locked, invites to the 7 free days. */
  | "trial"
  /** Free plan (or read-only), free week used: locked, invites to Pro. */
  | "pro"
  /** AI preparation switched off for everyone (or its state did not load): the option is not shown. */
  | "off";

export function aiOption(o: { paid: boolean; elig: CanApply["status"] | null; prep: PrepInput; trialAvailable: boolean }): AiOptionKind {
  if (!o.paid) return o.trialAvailable ? "trial" : "pro";
  if (!o.prep || !o.prep.enabled) return "off";
  if (!o.prep.paid) return o.trialAvailable ? "trial" : "pro";
  if (o.elig === "no") return "no";
  if (o.prep.left <= 0) return "quota";
  if (o.prep.status === "FAILED") return "retry";
  return o.elig === "check" ? "check" : "ok";
}

/** The AI can be asked for (a full preparation, or only the message). */
export const aiUsable = (k: AiOptionKind) => k === "ok" || k === "check" || k === "retry";

/** Application stages after "Guardada": the role is already applied to (or further), so the footer shows that state. */
export const APPLIED_STAGES = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING", "REJECTED", "NO_REPLY", "WITHDRAWN"] as const;

/** Where the panel's "Candidatar" stands. */
export type ApplyStage =
  | "loading"
  | "error"
  | "closed"
  /** Nothing started: "Candidatar" opens the dialog at the choice. */
  | "apply"
  /** A preparation is queued or running: "Candidatar" opens the dialog at the progress steps. */
  | "preparing"
  /** A preparation is ready: "Candidatar" opens the dialog at the review. */
  | "review"
  /** Applied (or further) on the board: the button shows the state and leads to Candidaturas. */
  | "applied";

export function applyStage(o: { data: PanelData; prepLoading: boolean; prepStatus: string | null | undefined; appStatus: string | null | undefined }): ApplyStage {
  if (o.data === "closed") return "closed";
  if (o.data === "error") return "error";
  if (o.data === "loading" || o.prepLoading) return "loading";
  if (o.appStatus && (APPLIED_STAGES as readonly string[]).includes(o.appStatus)) return "applied";
  if (o.prepStatus === "QUEUED" || o.prepStatus === "RUNNING") return "preparing";
  if (o.prepStatus === "READY") return "review";
  return "apply";
}

/** The steps of a preparation as the queue really knows them (no fake bar): sent → being written → ready. */
export type PrepStep = "queued" | "running" | "ready";
export type StepState = "done" | "active" | "todo";
export function prepSteps(status: string | null | undefined): Record<PrepStep, StepState> {
  if (status === "READY") return { queued: "done", running: "done", ready: "done" };
  if (status === "RUNNING") return { queued: "done", running: "active", ready: "todo" };
  return { queued: "active", running: "todo", ready: "todo" };
}

type AskRow = { status: string; listingOpenedAt: Date | string | null; applyAskedAt: Date | string | null };
const ms = (d: Date | string | null) => (d == null ? null : typeof d === "string" ? Date.parse(d) : d.getTime());

/**
 * "Já te candidataste?" is asked only while the role is still "Guardada", once per listing opened from the flow: an answer
 * given after the last opening means the question is not asked again until the person opens the listing again.
 */
export function shouldAskApplied(app: AskRow | null | undefined): boolean {
  if (!app || app.status !== "SAVED") return false;
  const opened = ms(app.listingOpenedAt);
  if (opened == null) return false;
  const asked = ms(app.applyAskedAt);
  return asked == null || asked < opened;
}

export const APPLY_REMINDER_DAYS = 2;
/** A reminder nobody acted on leaves Hoje after this many days (it never nags forever). */
export const APPLY_REMINDER_KEEP_DAYS = 14;
const DAY = 86_400_000;

type ReminderRow = { status: string; applyLaterAt: Date | null; applyReminderDoneAt: Date | null };

/** Hoje task "Ainda te queres candidatar a …?": 2 days after "Ainda não", while still Guardada, once per role. */
export function applyReminderDue(app: ReminderRow, now: Date): boolean {
  if (app.status !== "SAVED" || !app.applyLaterAt || app.applyReminderDoneAt) return false;
  const age = now.getTime() - app.applyLaterAt.getTime();
  return age >= APPLY_REMINDER_DAYS * DAY && age < (APPLY_REMINDER_DAYS + APPLY_REMINDER_KEEP_DAYS) * DAY;
}

/** One CV the person can apply with: a version made or improved in the App, or the file they imported. */
export type CvChoice = {
  /** "v:<CvVersion id>" or "file". */
  key: string;
  kind: "version" | "file";
  /** CvVersion id (versions only). */
  id: string | null;
  label: string;
  /** CvVersion source (BASE, MANUAL, AI_JOB…) or "FILE". */
  source: string;
  /** Last change (versions) or upload date (file), ISO. */
  at: string;
  score: number | null;
  /** Prepared for this very role (AI_JOB / Market Match with the same job). */
  forThisJob: boolean;
  /** Prepared for another role: listed, but only suggested when nothing else exists. */
  forOtherJob?: boolean;
  /** The one we suggest: prepared for this role, else the best score, else the newest (a CV made for another role last). */
  best: boolean;
};

/** Orders the choices (suggested first, then newest) and marks the suggested one. */
export function rankCvChoices(list: Omit<CvChoice, "best">[]): CvChoice[] {
  if (!list.length) return [];
  const newest = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at);
  const byDate = [...list].sort(newest);
  const pick =
    byDate.find((c) => c.forThisJob) ??
    [...byDate].filter((c) => c.score != null && !c.forOtherJob).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || newest(a, b))[0] ??
    byDate.find((c) => !c.forOtherJob) ??
    byDate[0]!;
  return [{ ...pick, best: true }, ...byDate.filter((c) => c.key !== pick.key).map((c) => ({ ...c, best: false }))];
}

// ——— Apply by e-mail (Pedro 30/11, item 11) ———

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}/g;
/** A verb that sends something (en/pt/es/fr/de/it) … */
const SEND_RE = /\b(send|sending|e-?mail|mail|submit|forward|write to|apply|env[ií][ae]\w*|mand[ae]\w*|remet\w*|submet\w*|candidat[ae]\w*|postula\w*|envoy\w*|schick\w*|send\w*|bewerb\w*|invia\w*|candida\w*)\b/i;
/** … and the thing sent: an application, a CV, a cover letter. */
const DOC_RE = /\b(cv|c\.v\.|resume|résumé|curr[ií]cul\w*|cover letter|application|applications|candidatura|candidature|solicitud|lettre de motivation|lebenslauf|bewerbung\w*|portfolio)\b/i;
/** Sentences that mention an e-mail for something other than applying. */
const NOT_APPLY_RE = /accommodat|error|did not receive|didn.t receive|trouble|difficult|technical issue|besoin d.aide|\baide\b|\bhelp\b|ayuda|ajuda|accessib|disabilit|adjustment|assistance|privacy|data protection|gdpr|personal data|unsubscribe|fraud|scam|phishing|question|queries|query|inquir|agenc|press|media|partnership|sales@|billing|invoice|complain|report|dados pessoais|privacidade|dúvidas|duvidas|preguntas|datos personales/i;
const NOT_APPLY_LOCAL = /^(no-?reply|do-?not-?reply|privacy|dpo|gdpr|legal|abuse|security|unsubscribe|press|media|sales|billing|accommodations?|accessibility)$/i;
const PLACEHOLDER_DOMAIN = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|domain\.com|email\.com|company\.com|yourcompany\.com)$/i;

function cleanAddress(raw: string): string | null {
  const a = raw.replace(/[.,;:]+$/, "").toLowerCase();
  const [local, domain] = a.split("@");
  if (!local || !domain || NOT_APPLY_LOCAL.test(local) || PLACEHOLDER_DOMAIN.test(domain)) return null;
  if (/\.(png|jpe?g|gif|svg|webp)$/i.test(domain)) return null;
  return a;
}

/**
 * The address the ad asks applications to be sent to, extracted conservatively (never invented):
 * - the apply link itself is `mailto:` → that address;
 * - otherwise one address in the ad, in a sentence that asks to send an application / CV (send verb + document), and that
 *   is not about accommodations, privacy, questions or agencies;
 * - two different candidate addresses → null (ambiguous).
 */
export function extractApplyEmail(text: string | null | undefined, applyUrl?: string | null): string | null {
  const mailto = applyUrl?.trim().match(/^mailto:([^?]+)/i);
  if (mailto) {
    const a = cleanAddress(decodeURIComponent(mailto[1]!));
    if (a) return a;
  }
  if (!text) return null;
  const found = new Set<string>();
  // Markdown links "[x](mailto:a@b.c)" and bare addresses, sentence by sentence.
  const plain = text.replace(/\]\(mailto:([^)]+)\)/gi, " $1)");
  for (const sentence of plain.split(/(?<=[.!?])\s+|\n+/)) {
    const hits = sentence.match(EMAIL_RE);
    if (!hits) continue;
    if (NOT_APPLY_RE.test(sentence)) continue;
    const words = sentence.replace(EMAIL_RE, " ");
    if (!SEND_RE.test(words) || !DOC_RE.test(words)) continue;
    for (const h of hits) {
      const a = cleanAddress(h);
      if (a) found.add(a);
    }
  }
  return found.size === 1 ? [...found][0]! : null;
}

/** mailto: with subject and body. The CV cannot travel in a mailto link: the flow downloads the PDF beside it. */
export function mailtoHref(to: string, subject: string, body: string): string {
  const q = [`subject=${encodeURIComponent(subject.slice(0, 200))}`];
  if (body.trim()) q.push(`body=${encodeURIComponent(body.slice(0, 1800))}`);
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?${q.join("&")}`;
}
