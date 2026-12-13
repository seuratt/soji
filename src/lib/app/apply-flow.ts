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

export function aiOption(o: { paid: boolean; elig: CanApply["status"] | null; prep: PrepInput; trialAvailable: boolean; freePrep?: boolean }): AiOptionKind {
  // Onda B: the free plan's 1 AI preparation goes through the preparation state (prep.paid is then true).
  if (!o.paid && !o.freePrep) return o.trialAvailable ? "trial" : "pro";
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
/** WITHDRAWN ("Já não quero" / Desisti) is not here: the person can still apply again (QA M11). */
export const APPLIED_STAGES = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING", "REJECTED", "NO_REPLY"] as const;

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

/**
 * Motion M10: which step the Candidatar dialog shows. While the dialog shows the queue and the preparation turns READY,
 * the progress step stays for a short hold (`holding`: the last checks draw) before the review is revealed; FAILED
 * goes back to the choice.
 */
export function applyShownStep<S extends "choose" | "progress" | "review">(step: S, status: string | null | undefined, holding: boolean): S | "choose" | "progress" | "review" {
  if (step !== "progress") return step;
  if (status === "READY") return holding ? "progress" : "review";
  if (status === "FAILED") return "choose";
  return step;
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
  /** Imported file only: "pdf" or "docx" (the e-mail step only offers a real PDF). */
  fileType?: "pdf" | "docx";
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

// ——— Apply by e-mail (Pedro 30/11, item 11; tightened after QA I2) ———

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}/g;
const ONE_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;
/**
 * Clear instructions to send the application itself: a send verb with the CV / résumé / application as its object
 * ("send your CV to", "email your resume to", "envia o teu CV para", "envía tu CV a", "schicke deine Bewerbung").
 * "e-mail", "mail" or "apply" alone never count.
 */
const STRONG_RE = [
  /\b(send|submit|forward|e-?mail|mail)\s+(us\s+|over\s+)?(a\s+copy\s+of\s+)?((your|a|an|the)\s+)?((updated|full|detailed|current)\s+)?(cv|c\.v\.|resume|résumé|application|cover letter)s?\b/i,
  /\b(envi[ae]\w*|mand[ae]\w*|remet[ae]\w*)\s+((o|a)\s+)?((teu|tua|seu|sua|vosso|vossa)\s+)?(cv|curr[ií]cul\w*|candidatura)\b/i,
  /\b(env[ií][ae]\w*|mand[ae]\w*|remit[ae]\w*)\s+((tu|su|el|la)\s+)?(cv|curr[ií]cul\w*|candidatura|solicitud)\b/i,
  /\b(envoy\w*|adress\w*)\s+(votre|ton|un)\s+(cv|candidature)\b/i,
  /\b(schick\w*|sende\w*|send\w*)\s+(uns\s+)?(deine|ihre|deinen|ihren)\s+(lebenslauf|bewerbung\w*)/i,
];
/** Other clear forms, without a personal (gmail, outlook…) address: "apply by e-mail", "applications should be sent to", "candidaturas para". */
const CLEAR_RE = [
  /\bapply\s+(by|via)\s+e-?mail\b/i,
  /\b(applications?|cvs?|resumes?)\s+((should|can|must|may)\s+)?(be\s+)?(sent|submitted|forwarded|e-?mailed)\s+to\b/i,
  /\bcandidaturas?\s+(para|por\s+e-?mail)\b/i,
  /\bpostula(r|te|ción)?\s+(por|vía)\s+(correo|e-?mail)\b/i,
  /\bbewerbung\w*[^.]*\be-?mail\s+an\b/i,
];
/** Sentences that mention an address for something other than applying (status, support, referrals, examples…). */
const NOT_APPLY_RE = /accommodat|error|did not receive|didn.t receive|trouble|difficult|technical issue|besoin d.aide|\baide\b|\bhelp\b|ayuda|ajuda|accessib|disabilit|adjustment|assistance|privacy|data protection|gdpr|personal data|unsubscribe|fraud|scam|phishing|question|queries|query|inquir|agenc|press|media|partnership|sales@|billing|invoice|complain|report|dados pessoais|privacidade|dúvidas|duvidas|preguntas|datos personales|status|support|refer|friend|recommend|\blike\b|e\.g\.|for example|such as|por exemplo|por ejemplo|\btheir\b/i;
const NOT_APPLY_LOCAL = /^(no-?reply|do-?not-?reply|privacy|dpo|gdpr|legal|abuse|security|unsubscribe|press|media|sales|billing|accommodations?|accessibility|support|help|helpdesk|referrals?|refer|hello)$/i;
const PLACEHOLDER_DOMAIN = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|domain\.com|email\.com|company\.com|yourcompany\.com)$/i;
const PERSONAL_DOMAIN = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|mail|yandex)\.[a-z.]+$/i;

function cleanAddress(raw: string, personalOk: boolean): string | null {
  const a = raw.trim().replace(/[.,;:]+$/, "").toLowerCase();
  if (!ONE_EMAIL.test(a)) return null;
  const [local, domain] = a.split("@");
  if (!local || !domain || NOT_APPLY_LOCAL.test(local) || PLACEHOLDER_DOMAIN.test(domain)) return null;
  if (/\.(png|jpe?g|gif|svg|webp)$/i.test(domain)) return null;
  if (!personalOk && PERSONAL_DOMAIN.test(domain)) return null;
  return a;
}

function decodeSafe(x: string): string | null {
  try {
    return decodeURIComponent(x);
  } catch {
    return null;
  }
}

/**
 * The address the ad asks applications to be sent to, extracted conservatively (never invented):
 * - the apply link itself is `mailto:` with exactly one address → that address;
 * - otherwise one address in the ad, in a sentence with a clear application instruction (`STRONG_RE` / `CLEAR_RE`), not
 *   about status, support, referrals, accommodations, privacy, questions, agencies or examples; a personal address
 *   (gmail, outlook…) only with a strong "send your CV to";
 * - two different candidate addresses → null (ambiguous). Malformed input never throws.
 */
export function extractApplyEmail(text: string | null | undefined, applyUrl?: string | null): string | null {
  const mailto = applyUrl?.trim().match(/^mailto:([^?]+)/i);
  if (mailto) {
    const raw = decodeSafe(mailto[1]!);
    const a = raw && !/[,;]/.test(raw) ? cleanAddress(raw, true) : null;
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
    const strong = STRONG_RE.some((re) => re.test(words));
    if (!strong && !CLEAR_RE.some((re) => re.test(words))) continue;
    for (const h of hits) {
      const a = cleanAddress(h, strong);
      if (a) found.add(a);
    }
  }
  return found.size === 1 ? [...found][0]! : null;
}

/** The first `n` characters a person sees (grapheme clusters: never half an emoji). */
export function cutGraphemes(s: string, n: number): string {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (x: string) => Iterable<{ segment: string }> } }).Segmenter;
  const parts = Seg ? Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment) : Array.from(s);
  return parts.length <= n ? s : parts.slice(0, n).join("");
}

/** Above this the mail app may cut the link (Windows ~2k): the body is left out and the person copies the message. */
export const MAILTO_MAX = 1900;

/**
 * mailto: with subject and body, or null when the address is not one valid address (the flow then falls back to the
 * listing). The CV cannot travel in a mailto link: the flow downloads the PDF beside it. A long body is left out
 * (`withBody: false`) so the link never gets cut.
 */
export function mailtoHref(to: string, subject: string, body: string): { href: string; withBody: boolean } | null {
  try {
    if (!ONE_EMAIL.test(to)) return null;
    const head = `mailto:${to}?subject=${encodeURIComponent(cutGraphemes(subject, 200))}`;
    const full = body.trim() ? `${head}&body=${encodeURIComponent(cutGraphemes(body, 1800))}` : head;
    return full.length <= MAILTO_MAX ? { href: full, withBody: !!body.trim() } : { href: head, withBody: false };
  } catch {
    return null;
  }
}
