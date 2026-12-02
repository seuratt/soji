import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { SojiApi } from "./api";
import type { ModelClient } from "./model";
import { contactProblem } from "./privacy";
import { rejectionNote, systemPrompt, userPayload } from "./prompts";
import { toContract } from "./schemas";
import type { CallUsage, CvAiItem, JobPrepItem, TaskKind, WorkItem } from "./types";

/**
 * APP-556 · one item, start to end. Up to 3 attempts (the server counts them too):
 * - 200 → done; 422 with `retry` → ask again at once with the checker's reasons appended (the server kept the lease);
 *   422 without `retry` (third rejection or injection) → done, the server already marked it FAILED (no allowance spent);
 * - stop_reason "refusal" → reported as a failure without retry (the fallback chain already declined);
 * - stop_reason "max_tokens" → one more try with twice the room, then a failure without retry;
 * - provider errors: rate limit, overload, server and network errors → backoff and retry; bad request → failure without
 *   retry; authentication/permission → failure with retry (the item is not the problem) and the worker stops.
 * Every call's usage (tokens, cache, model) goes to the server with the result or the failure.
 */
export const MAX_ATTEMPTS = 3;

export type ProcessDeps = {
  api: SojiApi;
  model: ModelClient;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
  /** Backoff before each provider retry (ms). */
  backoff?: number[];
};
export type ProcessOutcome =
  | { state: "done"; attempts: number }
  | { state: "rejected"; attempts: number }
  | { state: "failed"; reason: string; attempts: number }
  | { state: "fatal"; reason: string };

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

export async function processItem(w: WorkItem, deps: ProcessDeps): Promise<ProcessOutcome> {
  const { api, model } = deps;
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const log = deps.log ?? (() => undefined);
  const backoff = deps.backoff ?? [2_000, 8_000, 30_000];
  const { queue, kind, item } = w;
  const usage: CallUsage[] = [];

  // Privacy: never send the person's contacts, even if the server's own check were ever bypassed.
  const contact = contactProblem(item);
  if (contact) {
    await api.fail(queue, item.id, contact, false, usage);
    log(`${queue} ${item.id} not sent: ${contact}`);
    return { state: "failed", reason: contact, attempts: 0 };
  }

  const system = systemPrompt(kind, item.instructions.rules);
  const messages: BetaMessageParam[] = [{ role: "user", content: [{ type: "text", text: userPayload(kind, item) }] }];
  let maxTokens: number | undefined;
  let grewOnce = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // One model call, with backoff on transient provider errors.
    let reply: Awaited<ReturnType<ModelClient["run"]>> | null = null;
    for (let i = 0; ; i++) {
      try {
        reply = await model.run({ kind, system, messages, maxTokens });
        break;
      } catch (e) {
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
          await api.fail(queue, item.id, `api_${e.status}`, true, usage);
          throw new FatalWorkerError(`provider rejected the key (${e.status}); the worker stops`);
        }
        if (transient(e) && i < backoff.length) {
          log(`${queue} ${item.id} provider ${e instanceof Anthropic.APIError ? e.status ?? "network" : "error"}, retry in ${backoff[i]}ms`);
          await sleep(backoff[i]!);
          continue;
        }
        const status = e instanceof Anthropic.APIError ? `api_${e.status ?? "error"}` : "api_error";
        const retry = !(e instanceof Anthropic.BadRequestError || e instanceof Anthropic.NotFoundError || e instanceof Anthropic.UnprocessableEntityError);
        await api.fail(queue, item.id, status, retry, usage);
        return { state: "failed", reason: status, attempts: attempt };
      }
    }
    const { message, json } = reply!;
    const call = (outcome: CallUsage["outcome"]): CallUsage => ({ ...reply!.usage, attempt, outcome });

    if (message.stop_reason === "refusal") {
      usage.push(call("refusal"));
      const reason = `refusal:${message.stop_details?.category ?? "none"}`;
      await api.fail(queue, item.id, reason, false, usage);
      return { state: "failed", reason, attempts: attempt };
    }
    if (message.stop_reason === "max_tokens") {
      usage.push(call("max_tokens"));
      if (!grewOnce) {
        grewOnce = true;
        maxTokens = Math.min(128_000, (maxTokens ?? (kind === "MESSAGE" || kind === "LETTER" ? 16_000 : 32_000)) * 2);
        attempt--; // the cut answer was never submitted, so the server's attempt count is unchanged
        continue;
      }
      await api.fail(queue, item.id, "max_tokens", false, usage);
      return { state: "failed", reason: "max_tokens", attempts: attempt };
    }
    if (!json) {
      // Structured outputs make this rare; treat it like a schema rejection we found ourselves (no server round trip).
      usage.push(call("rejected"));
      if (attempt >= MAX_ATTEMPTS) {
        await api.fail(queue, item.id, "no_json", false, usage);
        return { state: "failed", reason: "no_json", attempts: attempt };
      }
      messages.push({ role: "assistant", content: message.content }, { role: "user", content: [{ type: "text", text: rejectionNote(["schema"]) }] });
      continue;
    }

    const flagged = json.injectionSuspected === true;
    usage.push(call(flagged ? "injection" : "ok"));
    const r = await api.submit(queue, item.id, toContract(kind, json), usage);
    if (r.status === 200 && r.ok) {
      log(`${queue} ${item.id} ${kind} ready (attempt ${attempt})`);
      return { state: "done", attempts: attempt };
    }
    if (r.status === 422 && r.retry && attempt < MAX_ATTEMPTS) {
      // The usage already reached the server with this result; the next submission carries only the new calls.
      usage.length = 0;
      log(`${queue} ${item.id} rejected (${(r.issues ?? []).join(",")}), asking again`);
      messages.push({ role: "assistant", content: message.content }, { role: "user", content: [{ type: "text", text: rejectionNote(r.issues ?? []) }] });
      continue;
    }
    // Injection, a third rejection, or the item is gone (409/410): the server has decided; nothing more to do.
    log(`${queue} ${item.id} closed by the server (status ${r.status}${flagged ? ", injection flagged" : ""})`);
    return { state: "rejected", attempts: attempt };
  }
  return { state: "rejected", attempts: MAX_ATTEMPTS };
}
