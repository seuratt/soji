import type { CallUsage, CvAiItem, JobPrepItem, Queue, ResultReply } from "./types";

/**
 * APP-556 · the SOJI side of the contract: the existing claim/result routes (APP_AGENT_API_KEY) plus the failure route.
 * This talks to our own server, not to Anthropic (the Anthropic calls go only through the SDK in model.ts).
 */
export interface SojiApi {
  claimJobPreps(limit: number): Promise<JobPrepItem[]>;
  claimCvAi(limit: number): Promise<CvAiItem[]>;
  submit(queue: Queue, id: string, result: unknown, usage: CallUsage[]): Promise<ResultReply>;
  fail(queue: Queue, id: string, reason: string, retry: boolean, usage: CallUsage[]): Promise<{ status: number }>;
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
  const result = (path: string) => async (id: string, res: unknown, usage: CallUsage[]): Promise<ResultReply> => {
    const r = await post(path, { id, result: res, usage });
    return { status: r.status, ok: r.data.ok === true, issues: Array.isArray(r.data.issues) ? (r.data.issues as string[]) : undefined, retry: r.data.retry === true };
  };
  const submitJob = result("/api/app/agent/job-prep/result");
  const submitCv = result("/api/app/agent/cv/result");
  return {
    claimJobPreps: async (limit) => items<JobPrepItem>(await post("/api/app/agent/job-prep/claim", { limit })),
    claimCvAi: async (limit) => items<CvAiItem>(await post("/api/app/agent/cv/claim", { limit })),
    submit: (queue, id, res, usage) => (queue === "JOB_PREP" ? submitJob(id, res, usage) : submitCv(id, res, usage)),
    fail: async (queue, id, reason, retry, usage) => ({ status: (await post("/api/app/agent/ai/fail", { queue, id, reason, retry, usage })).status }),
  };
}
