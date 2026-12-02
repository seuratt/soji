import type { SojiApi } from "./api";
import type { ModelClient } from "./model";
import { FatalWorkerError, kindOf, processItem, type ProcessOutcome } from "./process";
import type { WorkItem } from "./types";

/**
 * APP-556 · the loop: claim from both queues, process one item at a time, then wait 5 s when there was work or 30 s when
 * both queues were empty. While the monthly AI cap is reached the server's claim returns nothing, so the worker spends nothing.
 */
export type LoopDeps = { api: SojiApi; model: ModelClient; batch: number; pollBusyMs: number; pollIdleMs: number; log: (l: string) => void; sleep?: (ms: number) => Promise<void> };

export async function claimAll(api: SojiApi, batch: number): Promise<WorkItem[]> {
  const [preps, cvs] = await Promise.all([api.claimJobPreps(batch), api.claimCvAi(batch)]);
  return [
    ...preps.map((item) => ({ queue: "JOB_PREP" as const, kind: kindOf({ queue: "JOB_PREP", item }), item })),
    ...cvs.map((item) => ({ queue: "CV_AI" as const, kind: kindOf({ queue: "CV_AI", item }), item })),
  ];
}

/** One round: claim, process. Returns the outcomes (empty when there was nothing to do). */
export async function runOnce(deps: LoopDeps): Promise<ProcessOutcome[]> {
  const work = await claimAll(deps.api, deps.batch);
  const out: ProcessOutcome[] = [];
  for (const w of work) out.push(await processItem(w, { api: deps.api, model: deps.model, log: deps.log, sleep: deps.sleep }));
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
