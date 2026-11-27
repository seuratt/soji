import { z } from "zod";
import { CV_DOC_LIMITS as CL } from "./cv-limits";

const Severity = z.enum(["critical", "warning", "info"]);

/**
 * The rebuilt CV worded for one role (Market Match). It carries only what differs from `improvedCv`: the headline, the summary, the skills
 * in the order that suits the role, and the bullets worded differently (each tied to the bullet it replaces). Roles, dates, employers and
 * everything else are the main CV's, so a version can never add a fact the main CV does not have.
 */
export const TailoredCv = z.object({
  jobId: z.string().max(160),
  headline: z.string().max(120),
  summary: z.string().max(600),
  skills: z.array(z.string().max(60)).max(30),
  /** `role` and `bullet` are positions in the main CV; `before` is that bullet word for word. */
  bulletRewrites: z.array(z.object({ role: z.number().int().min(0).max(11), bullet: z.number().int().min(0).max(7), before: z.string().max(300), text: z.string().max(300) })).max(8),
  /** For a role, the order its bullets are shown in (positions in the main CV). A role left out keeps its order. */
  bulletOrder: z.array(z.object({ role: z.number().int().min(0).max(11), order: z.array(z.number().int().min(0).max(7)).max(8) })).max(12),
});
export type TailoredCvT = z.infer<typeof TailoredCv>;

/** What the analysis runner returns for a paid CV Rebuild. Everything the user will read or receive comes from here. */
export const CvAnalysisResult = z.object({
  schemaVersion: z.literal(1),
  kind: z.literal("paid_report"),
  detectedCvLanguage: z.string().max(8),
  reportLocale: z.string().max(8),
  injectionSuspected: z.boolean(),
  /** Blunt, honest verdict on the CV as it stands. Direct but respectful; no promises about outcomes. */
  verdict: z.string().max(900),
  overall: z.object({
    summary: z.string().max(600),
    strengths: z.array(z.string().max(220)).max(6),
    topPriorities: z.array(z.string().max(220)).max(5),
  }),
  remoteAiFit: z.object({
    expertiseSignals: z.array(z.string().max(160)).max(8),
    missingSignals: z.array(z.string().max(160)).max(8),
    platformsFitNotes: z.string().max(500),
  }),
  ats: z.object({
    formatNotes: z.array(z.string().max(240)).max(8),
    keywordsPresent: z.array(z.string().max(40)).max(15),
    keywordsMissing: z.array(z.string().max(40)).max(15),
    sectionNotes: z.array(z.string().max(240)).max(6),
  }),
  toneMatch: z.object({
    summaryAssessment: z.string().max(500),
    summaryRewriteEnglish: z.string().max(600),
    toneNotes: z.array(z.string().max(240)).max(6),
    skillsAssessment: z.string().max(500),
    skillsToAdd: z.array(z.string().max(60)).max(12),
    skillsToRemove: z.array(z.string().max(60)).max(8),
  }),
  regionWarnings: z
    .array(z.object({ type: z.enum(["photo", "dob", "marital_status", "national_id", "address", "religion", "other"]), note: z.string().max(240) }))
    .max(8),
  issues: z
    .array(
      z.object({
        id: z.string().max(40),
        severity: Severity,
        category: z.enum(["format", "structure", "contact", "impact", "remote_fit", "language"]),
        title: z.string().max(120),
        why: z.string().max(300),
        fix: z.string().max(400),
        evidenceQuote: z.string().max(200).optional(),
      }),
    )
    .max(25),
  rewrites: z
    .array(
      z.object({
        section: z.string().max(60),
        before: z.string().max(500),
        afterEnglish: z.string().max(600),
        formula: z.object({ actionVerb: z.string().max(40), task: z.string().max(200), result: z.string().max(200) }),
        explanation: z.string().max(300),
        placeholders: z.array(z.string().max(120)).max(6),
      }),
    )
    .max(40),
  /** Interview defence: the claims a recruiter is most likely to probe, each tied to a quote from the CV. Answers use only facts in the CV. */
  interviewRisks: z
    .array(z.object({ claim: z.string().max(200), quote: z.string().max(300), question: z.string().max(240), whyAsked: z.string().max(240), answerOutline: z.string().max(500) }))
    .max(5)
    .optional(),
  /** Scope and contribution per role as the CV states them. Never a universal seniority grade. */
  seniority: z
    .object({
      positioning: z.string().max(400),
      scope: z
        .array(z.object({ role: z.string().max(120), contribution: z.enum(["execution", "collaboration", "leadership", "people_management", "strategy"]), quote: z.string().max(300), note: z.string().max(240) }))
        .max(8),
    })
    .optional(),
  /** Each relevant skill against the proof the CV gives for it. */
  skillProof: z
    .array(z.object({ skill: z.string().max(60), status: z.enum(["demonstrated", "declared", "insufficient"]), quote: z.string().max(300).optional(), suggestion: z.string().max(240) }))
    .max(20)
    .optional(),
  /** Only when the customer pasted a job posting: each requirement, the evidence in the CV, and what to do about it. */
  jobFit: z
    .object({
      jobTitle: z.string().max(140),
      summary: z.string().max(500),
      requirements: z
        .array(z.object({ requirement: z.string().max(240), kind: z.enum(["required", "preferred"]), status: z.enum(["demonstrated", "partial", "not_shown"]), evidence: z.string().max(300), action: z.string().max(300) }))
        .max(15),
    })
    .optional(),
  /** Up to three questions whose answers would most improve the CV. Shown after delivery; the customer may skip all of them. */
  followUps: z.array(z.object({ id: z.string().max(20), question: z.string().max(240), why: z.string().max(200) })).max(3).optional(),
  /** For each scored finding of the checker (ENGINE_REPORT) the rebuild was aimed at: whether the rebuilt CV resolves it, and why not when it cannot. */
  engineResolution: z.array(z.object({ id: z.string().max(12), status: z.enum(["resolved", "partial", "unresolved"]), note: z.string().max(240) })).max(25).optional(),
  /** Market Match only: a short application message for each of the top roles listed in the request ("market" block). */
  /** Market Match only: the best roles out of the verified ones, ranked, each with how well it fits and why. */
  marketSelection: z.array(z.object({ jobId: z.string().max(160), fit: z.number().min(0).max(100), why: z.string().max(260) })).max(20).optional(),
  applicationMessages: z.array(z.object({ jobId: z.string().max(160), text: z.string().max(1400) })).max(3).optional(),
  /** Market Match only: one version of the rebuilt CV for each of the top roles, written as the differences from `improvedCv`. */
  tailoredCvs: z.array(TailoredCv).max(3).optional(),
  /** Where the analyst's own read of the original CV differs from the checker's (ENGINE_REPORT): a finding it does not agree with, or something the checker missed. For the reviewer only; the customer never sees it. */
  engineDisagreements: z.array(z.object({ kind: z.enum(["disagree", "missed"]), id: z.string().max(40), note: z.string().max(300), evidenceQuote: z.string().max(200).optional() })).max(15).optional(),
  improvedCv: z.object({
    headline: z.string().max(CL.headline),
    summary: z.string().max(CL.summary),
    experience: z
      .array(
        z.object({
          company: z.string().max(120),
          title: z.string().max(120),
          start: z.string().max(20),
          end: z.string().max(20),
          location: z.string().max(80).optional(),
          bullets: z.array(z.string().max(CL.bulletLength)).max(CL.bullets),
        }),
      )
      .max(CL.roles),
    education: z.array(z.object({ institution: z.string().max(140), degree: z.string().max(140), year: z.string().max(20).optional() })).max(8),
    skills: z.array(z.string().max(CL.skillLength)).max(CL.skills),
    languages: z.array(z.object({ language: z.string().max(40), level: z.string().max(40) })).max(8),
    certifications: z.array(z.string().max(140)).max(12),
    links: z.array(z.string().max(200)).max(6),
  }),
});
export type ApplicationMessage = { jobId: string; text: string };
export type MarketPick = { jobId: string; fit: number; why: string };
export type CvAnalysisResultT = z.infer<typeof CvAnalysisResult>;

/** User answers for the "Complete your CV" step. Plain text only; never goes near the model. */
export const MAX_FILL_CHARS = 200;
/** What the customer changed in the "adjust my CV" wizard. Plain text, by position; the model never sees it. */
export type CvEdits = { headline?: string; summary?: string; skills?: string[]; experience?: { bullets: string[] }[]; links?: string[] };
/** What the customer adds on top of the CV: a pasted job posting (before the first run) and answers to the follow-up questions (after delivery). Plain text, treated as untrusted data. */
export type CvExtra = {
  jobText?: string;
  answers?: { id: string; question: string; answer: string; skipped?: "unknown" | "private" }[];
  /** Number of times details were sent after delivery. */
  rounds?: number;
  submittedAt?: string;
  /** A re-run result waiting for the owner; the delivered one stays what the customer sees until it is approved. */
  pending?: unknown;
};
/** Where a Market Match request stands with the scout (the routine that looks for roles our sources do not list). Kept in `fills`, so it needs no new column. */
export type ScoutState = {
  /** Search rounds asked for so far. */
  round: number;
  /** "wanted": a round waits for the scout (or for `nextAt`). "served": the scout answered, or the wait ran out. */
  status: "wanted" | "served";
  /** When the scout may be given the round: a retry is spread over days. */
  nextAt?: string;
  wantedAt?: string;
  /** The scout took the round and has until then to answer; nobody else is given it meanwhile. */
  leaseUntil?: string;
  /** Roles the scout added over all rounds. */
  added: number;
  /** The last round's candidates that were turned down, by reason. */
  rejected?: Record<string, number>;
  /** The search stopped with fewer than three roles; the owner was told. */
  gaveUpAt?: string;
};
export type CvFills = { /** Market Match: where the search for more roles stands. */ scout?: ScoutState; /** Which parts of the reviewed CV the customer took over theirs (guided flow). */ wizardPicks?: unknown; /** PDF layout chosen by the customer (classic, compact or modern). */ template?: string; extra?: CvExtra; /** Profile links read from the original CV at delivery, so the PDF keeps them after the CV text is deleted. */ autoLinks?: string[]; edits?: CvEdits; contact?: { name?: string; email?: string; phone?: string; location?: string }; markers?: Record<string, string>; removeUnfilled?: boolean };
