/**
 * APP-556 · what the SOJI server hands the AI worker (claim routes) and what the worker sends back. Mirrors
 * src/lib/app/job-prep/service.ts (JobPrepItem) and src/lib/app/cv-ai/service.ts (CvAiItem); the server validates every
 * answer again, so a drift here can only cause a 422, never a bad CV.
 */
export type CvDocLike = {
  headline: string;
  summary: string;
  experience: { company: string; title: string; start: string; end: string; location?: string; bullets: string[] }[];
  education: { institution: string; degree: string; year?: string }[];
  skills: string[];
  languages: { language: string; level: string }[];
  certifications: string[];
  links?: string[];
};

export type JobPrepItem = {
  id: string;
  mode: "full" | "message" | "letter";
  docLanguage: string;
  messageLanguage: string;
  note: string | null;
  /** APP-557 (A3) · facts the person confirmed for earlier gaps ("where I used it"); may be used, never extended. */
  confirmed?: { requirement: string; where: string }[];
  job: { title: string; company: string; text: string };
  cv: Omit<CvDocLike, "links">;
  instructions: { rules: string[]; output: string };
  /** R3-I2 · issued by the server at claim; sent with every usage report. */
  claimToken?: string;
  /** Codex provider · who may run this item (the person's consent, the € cap); absent = the Claude API only. */
  providers?: AiProvider[];
};

export type CvAiItem = {
  id: string;
  kind: "REVIEW" | "LANGUAGE" | "CREATE";
  locale: string;
  docLocale: string;
  targetLocale: string | null;
  profile: { targetRoles: string[]; languages: { code: string; level: string }[]; country: string | null };
  doc: CvDocLike;
  engine: unknown;
  /** CREATE only: the person's answers, already stripped of the question wording and examples by the server. */
  input?:
    | { targetRole: string; answers: { section: string; answer: string }[] }
    | {
        targetRole: string;
        experiences: { company: string; title: string; start: string; end: string; did: string; results: string }[];
        education: { school: string; degree: string; start: string; end: string }[];
        skills: string[];
        languages: { name: string; level: string }[];
        other: string;
      };
  instructions: { rules: string[] };
  /** R3-I2 · issued by the server at claim; sent with every usage report. */
  claimToken?: string;
  /** Codex provider · who may run this item (the person's consent, the € cap); absent = the Claude API only. */
  providers?: AiProvider[];
};

/** Codex provider · mirrors src/lib/app/job-prep/core.ts AiProvider and src/lib/app/ai/routing.ts ClaimOffer. */
export type AiProvider = "codex" | "anthropic";
/** What the worker can run right now, sent with every claim; `holdCodex` = items Codex may run must wait for Codex. */
export type ClaimOffer = { providers: AiProvider[]; holdCodex: boolean };

/** The task family decides the model, the frozen system prompt, the output schema and the effort. */
export type TaskKind = "JOB_PREP" | "MESSAGE" | "LETTER" | "REVIEW" | "LANGUAGE" | "CREATE";
export type Queue = "JOB_PREP" | "CV_AI";
export type WorkItem = { queue: "JOB_PREP"; kind: TaskKind; item: JobPrepItem } | { queue: "CV_AI"; kind: TaskKind; item: CvAiItem };

export type CallUsage = {
  model: string;
  attempt: number;
  outcome: "ok" | "rejected" | "refusal" | "max_tokens" | "error" | "injection";
  /** Index of the call inside this claim (0, 1, 2 … across attempts and fallback runs): with the claim token, the key. */
  call?: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

/** Server answer to a result: 200 ok; 422 with `retry` true = ask again now with `issues`; anything else = done. */
export type ResultReply = { status: number; ok: boolean; issues?: string[]; retry?: boolean; reasons?: string[] };
/** Round 9 · the server's deterministic checks only (no change to the item); 200 carries the verifier's input. */
export type PrecheckReply = { status: number; ok: boolean; issues?: string[]; verifierInput?: { kind: string; source: string; output: string } };
/** Round 9 · the verifier's verdict, sent with the result. */
export type Verification =
  | { status: "ok"; model?: string; unsupported: { text: string; category: string; reason: string }[] }
  | { status: "error"; reason?: string }
  | { status: "skipped" };
/** Server answer to a failure: with `again`, `retry` true = the server counted the attempt and kept the lease (go on now). */
export type FailReply = { status: number; retry?: boolean; state?: string; free?: boolean };
/** How a failure is reported: `again` = this attempt produced nothing usable, may I try once more now? (the server decides);
 * `retry` = give it back to the queue; neither = FAILED now. */
export type FailMode = {
  retry: boolean;
  again?: boolean;
  /** Codex provider · a technical failure (timeout, expired login, missing binary, limit with no fallback, worker error):
   * back to the queue WITHOUT using one of the person's attempts (the server caps how often). */
  free?: boolean;
};
