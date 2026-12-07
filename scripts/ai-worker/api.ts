import type { CallUsage, ClaimOffer, CvAiItem, FailMode, FailReply, JobPrepItem, PrecheckReply, Queue, ResultReply, TaskKind, Verification } from "./types";

/**
 * APP-556 · the SOJI side of the contract (APP_AGENT_API_KEY): claim, result, and since fix round 1 three bookkeeping calls:
 * - usage: what each provider call cost, sent right after the call and before anything else (a lost result still counts);
 * - extend: the lease heartbeat, before every model call (a slow item is never handed to a second runner);
 * - fail: an attempt that produced nothing to submit; the server counts attempts and answers whether to go on.
 * This talks to our own server, not to Anthropic (the Anthropic calls go only through the SDK in model.ts).
 */
export interface SojiApi {
  /** `offer` (Codex provider): what this worker can run now; absent = the Claude-only worker from before. */
  claimJobPreps(limit: number, offer?: ClaimOffer): Promise<JobPrepItem[]>;
  claimCvAi(limit: number, offer?: ClaimOffer): Promise<CvAiItem[]>;
  recordUsage(queue: Queue, id: string, kind: TaskKind | "VERIFY", usage: CallUsage[], claimToken?: string): Promise<{ status: number }>;
  extend(queue: Queue, id: string): Promise<{ status: number }>;
  submit(queue: Queue, id: string, result: unknown, verification?: Verification): Promise<ResultReply>;
  /** Round 9 · the deterministic checks only (no change to the item), before spending on the verifier. */
  precheck(queue: Queue, id: string, result: unknown): Promise<PrecheckReply>;
  fail(queue: Queue, id: string, reason: string, mode: FailMode): Promise<FailReply>;
}

export function httpApi(baseUrl: string, agentKey: string, fetchImpl: typeof fetch = fetch): SojiApi {
  const post = async (path: string, body: unknown) => {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${agentKey}` },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, data };
  };
  const items = <T,>(r: { status: number; data: Record<string, unknown> }): T[] => {
    if (r.status === 404) throw new Error("claim answered 404: wrong APP_AGENT_API_KEY or SOJI_BASE_URL");
    return r.status === 200 && Array.isArray(r.data.items) ? (r.data.items as T[]) : [];
  };
  const result = (path: string) => async (id: string, res: unknown, verification?: Verification): Promise<ResultReply> => {
    const r = await post(path, { id, result: res, ...(verification ? { verification } : {}) });
    return {
      status: r.status, ok: r.data.ok === true, issues: Array.isArray(r.data.issues) ? (r.data.issues as string[]) : undefined, retry: r.data.retry === true,
      reasons: Array.isArray(r.data.reasons) ? (r.data.reasons as string[]) : undefined,
    };
  };
  const submitJob = result("/api/app/agent/job-prep/result");
  const submitCv = result("/api/app/agent/cv/result");
  return {
    claimJobPreps: async (limit, offer) => items<JobPrepItem>(await post("/api/app/agent/job-prep/claim", { limit, ...(offer ?? {}) })),
    claimCvAi: async (limit, offer) => items<CvAiItem>(await post("/api/app/agent/cv/claim", { limit, ...(offer ?? {}) })),
    recordUsage: async (queue, id, kind, usage, claimToken) => ({ status: (await post("/api/app/agent/ai/usage", { queue, id, kind, usage, ...(claimToken ? { claimToken } : {}) })).status }),
    extend: async (queue, id) => ({ status: (await post("/api/app/agent/ai/extend", { queue, id })).status }),
    submit: (queue, id, res, verification) => (queue === "JOB_PREP" ? submitJob(id, res, verification) : submitCv(id, res, verification)),
    precheck: async (queue, id, res) => {
      const r = await post(queue === "JOB_PREP" ? "/api/app/agent/job-prep/precheck" : "/api/app/agent/cv/precheck", { id, result: res });
      const vi = r.data.verifierInput as PrecheckReply["verifierInput"];
      return { status: r.status, ok: r.data.ok === true, issues: Array.isArray(r.data.issues) ? (r.data.issues as string[]) : undefined, verifierInput: vi && typeof vi === "object" ? vi : undefined };
    },
    fail: async (queue, id, reason, mode) => {
      const r = await post("/api/app/agent/ai/fail", { queue, id, reason, retry: mode.retry, again: mode.again === true, ...(mode.free ? { free: true } : {}) });
      return { status: r.status, retry: r.data.retry === true, state: typeof r.data.state === "string" ? r.data.state : undefined, free: r.data.free === true };
    },
  };
}
