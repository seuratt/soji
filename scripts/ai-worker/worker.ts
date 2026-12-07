import type { SojiApi } from "./api";
import type { ModelClient } from "./model";
import { FatalWorkerError, kindOf, processItem, type ProcessOutcome } from "./process";
import type { TaskKind, WorkItem } from "./types";

/**
 * APP-556 · the loop: claim from both queues, process one item at a time, then wait 5 s when there was work or 30 s when
 * both queues were empty. While the monthly AI cap is reached the server's claim returns nothing, so the worker spends nothing.
 */
export type LoopDeps = { api: SojiApi; model: ModelClient; batch: number; pollBusyMs: number; pollIdleMs: number; log: (l: string) => void; sleep?: (ms: number) => Promise<void>; maxTokens?: (k: TaskKind) => number; verifier?: boolean };

/** Both queues; one failing claim never drops the items the other one already leased (M3). */
export async function claimAll(api: SojiApi, batch: number, log: (l: string) => void = () => undefined): Promise<WorkItem[]> {
  const [p, c] = await Promise.allSettled([api.claimJobPreps(batch), api.claimCvAi(batch)]);
  for (const r of [p, c]) if (r.status === "rejected") log(`claim failed: ${r.reason instanceof Error ? r.reason.message.slice(0, 200) : "error"}`);
  if (p.status === "rejected" && c.status === "rejected") throw p.reason;
  const preps = p.status === "fulfilled" ? p.value : [];
  const cvs = c.status === "fulfilled" ? c.value : [];
  return [
    ...preps.map((item) => ({ queue: "JOB_PREP" as const, kind: kindOf({ queue: "JOB_PREP", item }), item })),
    ...cvs.map((item) => ({ queue: "CV_AI" as const, kind: kindOf({ queue: "CV_AI", item }), item })),
  ];
}

/** One round: claim, process. Returns the outcomes (empty when there was nothing to do). */
export async function runOnce(deps: LoopDeps): Promise<ProcessOutcome[]> {
  // Codex-only mode in a cool-down (usage limit, expired login): claim nothing, so no item is leased for nothing.
  if (deps.model.available && !deps.model.available()) return [];
  const work = await claimAll(deps.api, deps.batch, deps.log);
  const out: ProcessOutcome[] = [];
  for (const w of work) out.push(await processItem(w, { api: deps.api, model: deps.model, log: deps.log, sleep: deps.sleep, maxTokens: deps.maxTokens, verifier: deps.verifier }));
  return out;
}

export async function runForever(deps: LoopDeps, signal?: AbortSignal) {
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  while (!signal?.aborted) {
    let busy = false;
    try {
      busy = (await runOnce(deps)).length > 0;
    } catch (e) {
      if (e instanceof FatalWorkerError) throw e;
      deps.log(`round failed: ${e instanceof Error ? e.message.slice(0, 200) : "error"}`);
    }
    await sleep(busy ? deps.pollBusyMs : deps.pollIdleMs);
  }
}
