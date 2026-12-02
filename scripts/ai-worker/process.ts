import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { SojiApi } from "./api";
import { echoOf, type CallTokens, type ModelClient } from "./model";
import { contactProblem } from "./privacy";
import { rejectionNote, systemPrompt, userPayload } from "./prompts";
import { toContract } from "./schemas";
import type { CallUsage, CvAiItem, FailMode, JobPrepItem, TaskKind, WorkItem } from "./types";

/**
 * APP-556 · one item, start to end. The SERVER counts attempts and decides (fix round 1, I5); the worker only asks:
 * - before every model call: extend the lease (409 = the item is gone, stop without spending);
 * - right after every model call: record its usage on its own call (retried once), before anything else (I2);
 * - result 200 → done; 422 with `retry` → ask again now with the checker's reasons; anything else → the server decided;
 * - no JSON or output cut at max_tokens → fail with `again`: the server counts the attempt and says whether to go on
 *   (max_tokens: the next try gets twice the configured room);
 * - stop_reason "refusal" (after the fallback chain) → FAILED, no retry;
 * - bad request (also on a re-ask) → FAILED, no retry; FAILED never uses the person's allowance;
 * - rate limit / overload / server / network errors → backoff (honouring retry-after), then back to the queue;
 * - authentication/permission → back to the queue and the worker stops (the key is the problem, not the item).
 * Whatever happens, an item never stays leased without a fail: an unexpected error gives it back to the queue.
 */
/** Local safety net only: the server's limit (3 attempts) normally ends things first. */
export const MAX_MODEL_CALLS = 6;

export type ProcessDeps = {
  api: SojiApi;
  model: ModelClient;
  /** Configured token room per kind (doubling after max_tokens starts from this). */
  maxTokens?: (kind: TaskKind) => number;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
  /** Backoff before each provider retry (ms); a longer retry-after from the provider wins (capped at 2 min). */
  backoff?: number[];
};
export type ProcessOutcome =
  | { state: "done"; attempts: number }
  | { state: "rejected"; attempts: number }
  | { state: "failed"; reason: string; attempts: number }
  | { state: "gone"; attempts: number };

export class FatalWorkerError extends Error {}

export function kindOf(w: { queue: "JOB_PREP"; item: JobPrepItem } | { queue: "CV_AI"; item: CvAiItem }): TaskKind {
  if (w.queue === "JOB_PREP") return w.item.mode === "message" ? "MESSAGE" : w.item.mode === "letter" ? "LETTER" : "JOB_PREP";
  return w.item.kind;
}

const transient = (e: unknown) =>
  e instanceof Anthropic.RateLimitError ||
  e instanceof Anthropic.InternalServerError ||
  e instanceof Anthropic.APIConnectionError ||
  (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 408 || e.status === 409));

/** retry-after (seconds or an HTTP date) in ms, or 0. */
function retryAfterMs(e: unknown): number {
  const h = e instanceof Anthropic.APIError ? e.headers : undefined;
  const v = h && typeof (h as Headers).get === "function" ? (h as Headers).get("retry-after") : null;
  if (!v) return 0;
  const s = Number(v);
  if (Number.isFinite(s)) return Math.max(0, s * 1000);
  const t = Date.parse(v);
  return Number.isFinite(t) ? Math.max(0, t - Date.now()) : 0;
}

export async function processItem(w: WorkItem, deps: ProcessDeps): Promise<ProcessOutcome> {
  const { api, model } = deps;
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const log = deps.log ?? (() => undefined);
  const backoff = deps.backoff ?? [2_000, 8_000, 30_000];
  const { queue, kind, item } = w;
  let concluded = false;
  const fail = async (reason: string, mode: FailMode) => {
    const r = await api.fail(queue, item.id, reason, mode);
    // With `again` the server either keeps the lease (retry) or has closed the item; without it, it is closed.
    if (!(mode.again && r.retry)) concluded = true;
    return r;
  };
  const record = async (calls: CallUsage[]) => {
    for (let i = 0; i < 2; i++) {
      try {
        const r = await api.recordUsage(queue, item.id, kind, calls);
        if (r.status === 200) return;
      } catch {
        /* retried once below */
      }
    }
    log(`${queue} ${item.id} usage NOT recorded (${calls.length} call(s))`);
  };

  try {
    // Privacy: never send the person's contacts, even if the server's own check were ever bypassed.
    const contact = contactProblem(item);
    if (contact) {
      await fail(contact, { retry: false });
      log(`${queue} ${item.id} not sent: ${contact}`);
      return { state: "failed", reason: contact, attempts: 0 };
    }

    const system = systemPrompt(kind, item.instructions.rules);
    const messages: BetaMessageParam[] = [{ role: "user", content: [{ type: "text", text: userPayload(kind, item) }] }];
    const base = deps.maxTokens?.(kind);
    let maxTokens: number | undefined;

    for (let n = 1; n <= MAX_MODEL_CALLS; n++) {
      // Heartbeat: the lease is ours for 30 more minutes, or the item is gone and nothing is spent.
      const ext = await api.extend(queue, item.id);
      if (ext.status === 409) {
        concluded = true;
        log(`${queue} ${item.id} lease gone, stopping`);
        return { state: "gone", attempts: n - 1 };
      }

      // One model call, with backoff on transient provider errors.
      let reply: Awaited<ReturnType<ModelClient["run"]>> | null = null;
      for (let i = 0; ; i++) {
        try {
          reply = await model.run({ kind, system, messages, maxTokens });
          break;
        } catch (e) {
          if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
            await fail(`api_${e.status}`, { retry: true });
            throw new FatalWorkerError(`provider rejected the key (${e.status}); the worker stops`);
          }
          if (transient(e) && i < backoff.length) {
            const wait = Math.min(120_000, Math.max(backoff[i]!, retryAfterMs(e)));
            log(`${queue} ${item.id} provider ${e instanceof Anthropic.APIError ? e.status ?? "network" : "error"}, retry in ${wait}ms`);
            await sleep(wait);
            continue;
          }
          const status = e instanceof Anthropic.APIError ? `api_${e.status ?? "error"}` : "api_error";
          // A bad request (first call or re-ask) will not get better: FAILED now, no allowance used.
          const retry = transient(e);
          await fail(status, { retry });
          return { state: "failed", reason: status, attempts: n };
        }
      }
      const { message, json } = reply!;
      const outcome: CallUsage["outcome"] =
        message.stop_reason === "refusal" ? "refusal" : message.stop_reason === "max_tokens" ? "max_tokens" : !json ? "rejected" : json.injectionSuspected === true ? "injection" : "ok";
      // Earlier runs of the same request were models that declined before a fallback.
      const calls = reply!.calls.map((c: CallTokens, i, all): CallUsage => ({ ...c, attempt: n, outcome: i < all.length - 1 ? "refusal" : outcome }));
      await record(calls);

      if (outcome === "refusal") {
        const reason = `refusal:${message.stop_details?.category ?? "none"}`;
        await fail(reason, { retry: false });
        return { state: "failed", reason, attempts: n };
      }
      if (outcome === "max_tokens") {
        const r = await fail("max_tokens", { retry: false, again: true });
        if (!r.retry) return { state: "failed", reason: "max_tokens", attempts: n };
        maxTokens = Math.min(128_000, (maxTokens ?? base ?? 32_000) * 2);
        continue;
      }
      if (outcome === "rejected") {
        // Structured outputs make this rare; the server counts it as an attempt and says whether to ask again.
        const r = await fail("no_json", { retry: false, again: true });
        if (!r.retry) return { state: "failed", reason: "no_json", attempts: n };
        messages.push(echoOf(message), { role: "user", content: [{ type: "text", text: rejectionNote(["schema"]) }] });
        continue;
      }

      const r = await api.submit(queue, item.id, toContract(kind, json!, item));
      if (r.status === 200 && r.ok) {
        concluded = true;
        log(`${queue} ${item.id} ${kind} ready (call ${n})`);
        return { state: "done", attempts: n };
      }
      if (r.status === 422 && r.retry) {
        log(`${queue} ${item.id} rejected (${(r.issues ?? []).join(",")}), asking again`);
        messages.push(echoOf(message), { role: "user", content: [{ type: "text", text: rejectionNote(r.issues ?? []) }] });
        continue;
      }
      // Injection, the last rejection, or the item is gone (409/410): the server has decided; nothing more to do.
      concluded = true;
      log(`${queue} ${item.id} closed by the server (status ${r.status}${outcome === "injection" ? ", injection flagged" : ""})`);
      return { state: "rejected", attempts: n };
    }
    await fail("local_call_limit", { retry: false });
    return { state: "failed", reason: "local_call_limit", attempts: MAX_MODEL_CALLS };
  } finally {
    // Never leave an item leased: anything unexpected (our server unreachable, a bug) gives it back to the queue.
    if (!concluded) await api.fail(queue, item.id, "worker_error", { retry: true }).catch(() => undefined);
  }
}
