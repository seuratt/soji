import type { CallUsage, CvAiItem, FailMode, FailReply, JobPrepItem, Queue, ResultReply, TaskKind } from "./types";

/**
 * APP-556 · the SOJI side of the contract (APP_AGENT_API_KEY): claim, result, and since fix round 1 three bookkeeping calls:
 * - usage: what each provider call cost, sent right after the call and before anything else (a lost result still counts);
 * - extend: the lease heartbeat, before every model call (a slow item is never handed to a second runner);
 * - fail: an attempt that produced nothing to submit; the server counts attempts and answers whether to go on.
 * This talks to our own server, not to Anthropic (the Anthropic calls go only through the SDK in model.ts).
 */
export interface SojiApi {
  claimJobPreps(limit: number): Promise<JobPrepItem[]>;
  claimCvAi(limit: number): Promise<CvAiItem[]>;
  recordUsage(queue: Queue, id: string, kind: TaskKind, usage: CallUsage[], claimToken?: string): Promise<{ status: number }>;
  extend(queue: Queue, id: string): Promise<{ status: number }>;
  submit(queue: Queue, id: string, result: unknown): Promise<ResultReply>;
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
  const result = (path: string) => async (id: string, res: unknown): Promise<ResultReply> => {
    const r = await post(path, { id, result: res });
    return { status: r.status, ok: r.data.ok === true, issues: Array.isArray(r.data.issues) ? (r.data.issues as string[]) : undefined, retry: r.data.retry === true };
  };
  const submitJob = result("/api/app/agent/job-prep/result");
  const submitCv = result("/api/app/agent/cv/result");
  return {
    claimJobPreps: async (limit) => items<JobPrepItem>(await post("/api/app/agent/job-prep/claim", { limit })),
    claimCvAi: async (limit) => items<CvAiItem>(await post("/api/app/agent/cv/claim", { limit })),
    recordUsage: async (queue, id, kind, usage, claimToken) => ({ status: (await post("/api/app/agent/ai/usage", { queue, id, kind, usage, ...(claimToken ? { claimToken } : {}) })).status }),
    extend: async (queue, id) => ({ status: (await post("/api/app/agent/ai/extend", { queue, id })).status }),
    submit: (queue, id, res) => (queue === "JOB_PREP" ? submitJob(id, res) : submitCv(id, res)),
    fail: async (queue, id, reason, mode) => {
      const r = await post("/api/app/agent/ai/fail", { queue, id, reason, retry: mode.retry, again: mode.again === true });
      return { status: r.status, retry: r.data.retry === true, state: typeof r.data.state === "string" ? r.data.state : undefined };
    },
  };
}
