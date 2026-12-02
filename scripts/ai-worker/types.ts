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
  input?: { targetRole: string; answers: { section: string; answer: string }[] };
  instructions: { rules: string[] };
};

/** The task family decides the model, the frozen system prompt, the output schema and the effort. */
export type TaskKind = "JOB_PREP" | "MESSAGE" | "LETTER" | "REVIEW" | "LANGUAGE" | "CREATE";
export type Queue = "JOB_PREP" | "CV_AI";
export type WorkItem = { queue: "JOB_PREP"; kind: TaskKind; item: JobPrepItem } | { queue: "CV_AI"; kind: TaskKind; item: CvAiItem };

export type CallUsage = {
  model: string;
  attempt: number;
  outcome: "ok" | "rejected" | "refusal" | "max_tokens" | "error" | "injection";
  /** Index of the run inside its request (fallback iterations): with the item and attempt, the server's idempotency key. */
  call?: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

/** Server answer to a result: 200 ok; 422 with `retry` true = ask again now with `issues`; anything else = done. */
export type ResultReply = { status: number; ok: boolean; issues?: string[]; retry?: boolean };
/** Server answer to a failure: with `again`, `retry` true = the server counted the attempt and kept the lease (go on now). */
export type FailReply = { status: number; retry?: boolean; state?: string };
/** How a failure is reported: `again` = this attempt produced nothing usable, may I try once more now? (the server decides);
 * `retry` = give it back to the queue; neither = FAILED now. */
export type FailMode = { retry: boolean; again?: boolean };
