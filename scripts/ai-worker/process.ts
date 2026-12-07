import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { SojiApi } from "./api";
import { echoOf, ItemFailedError, LeaseLostError, priorCallsOf, ProviderUnavailableError, type CallTokens, type ModelClient } from "./model";
import { redactItem } from "./privacy";
import { rejectionNote, systemPrompt, userPayload } from "./prompts";
import { toContract } from "./schemas";
import type { CallUsage, CvAiItem, FailMode, JobPrepItem, TaskKind, Verification, WorkItem } from "./types";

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
 * Codex provider (Pedro, 2026-12-08): technical failures (Codex timeout or error, expired login, missing binary, a limit
 * with no fallback, this worker's own crash) go back to the queue with fail mode `free`: no attempt of the person is used.
 * Only a bad model answer (no JSON after Codex's retry, the server's checks rejecting it) counts.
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
  /** Round 9 · run the second-pass verifier (worker config AI_VERIFIER, default on); false → "skipped". */
  verifier?: boolean;
};
export type ProcessOutcome =
  | { state: "done"; attempts: number }
  | { state: "rejected"; attempts: number }
  | { state: "failed"; reason: string; attempts: number }
  | { state: "gone"; attempts: number }
  /** Codex provider · a technical failure: back to the queue, no attempt used. */
  | { state: "requeued"; reason: string; attempts: number };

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
  const { queue, kind } = w;
  // Privacy (round 2): contact data is removed again before anything is sent; nothing is refused for it.
  const item = redactItem(w.item);
  let concluded = false;
  let seq = 0;
  // Worker QA 4 · "free" (no attempt used) exists only in Codex mode (a provider-aware worker), and only while this claim
  // has made no paid (non-Codex) call. With AI_PROVIDER unset every failure is reported exactly as in production.
  const codexMode = typeof model.claimOffer === "function";
  let paidCall = false;
  const freeOk = () => codexMode && !paidCall;
  const fail = async (reason: string, mode: FailMode) => {
    const r = await api.fail(queue, item.id, reason, mode);
    // With `again` the server either keeps the lease (retry) or has closed the item; without it, it is closed.
    if (!(mode.again && r.retry)) concluded = true;
    return r;
  };
  // Usage right after the call. Retried once on a network error: the server stores each call once (idempotency key
  // item + attempt + call index). 404/409 = the item is no longer ours: stop.
  const record = async (calls: CallUsage[], usageKind: TaskKind | "VERIFY" = kind): Promise<"ok" | "gone"> => {
    // Worker QA 3 · paid (Claude) calls and Codex runs go in separate reports, Claude first: a refused Codex report (403,
    // consent) can never drop a paid call, so the € cap never undercounts.
    const paid = calls.filter((c) => !c.model.startsWith("codex-"));
    const codex = calls.filter((c) => c.model.startsWith("codex-"));
    if (paid.length) paidCall = true;
    if (paid.length && codex.length) {
      const a = await record(paid, usageKind);
      const b = await record(codex, usageKind);
      return a === "gone" || b === "gone" ? "gone" : "ok";
    }
    for (let i = 0; i < 2; i++) {
      try {
        const r = await api.recordUsage(queue, item.id, usageKind, calls, item.claimToken);
        if (r.status === 200) return "ok";
        if (r.status === 404 || r.status === 409 || r.status === 403) return "gone";
      } catch {
        /* retried once below */
      }
    }
    log(`${queue} ${item.id} usage NOT recorded (${calls.length} call(s))`);
    return "ok";
  };

  /** The verifier step: precheck on the server, then (if it passed) one Haiku call, its usage recorded as "VERIFY". */
  const verify = async (contract: unknown): Promise<Verification | undefined> => {
    // Codex provider · the verifier is a Claude API call: skipped when the item does not allow it (consent, € cap).
    if (item.providers && !item.providers.includes("anthropic")) return { status: "skipped" };
    if (!deps.verifier || !model.verify) return deps.verifier === false ? { status: "skipped" } : undefined;
    let pre;
    try {
      pre = await api.precheck(queue, item.id, contract);
    } catch {
      return { status: "error", reason: "precheck_failed" };
    }
    // Not passing the deterministic checks (422) or gone (409/410): the submit gets the server's own answer; no verifier spend.
    if (pre.status !== 200 || !pre.verifierInput) return undefined;
    let extOk = false;
    try {
      extOk = (await api.extend(queue, item.id)).status === 200;
    } catch {
      extOk = false;
    }
    if (!extOk) return { status: "error", reason: "lease" };
    try {
      const v = await model.verify(pre.verifierInput);
      await record(v.calls.map((c, i, all): CallUsage => ({ ...c, attempt: 0, call: seq++, outcome: i < all.length - 1 ? "refusal" : v.message.stop_reason === "refusal" ? "refusal" : v.json ? "ok" : "rejected" })), "VERIFY");
      if (v.message.stop_reason === "refusal" || !v.json || !Array.isArray((v.json as { unsupported?: unknown }).unsupported)) return { status: "error", reason: v.message.stop_reason === "refusal" ? "refusal" : "no_json" };
      // Server contract: at most 30 items, text/reason ≤ 300 chars (anything longer would read as "not verified").
      const items = (v.json as { unsupported: { text: string; category: string; reason: string }[] }).unsupported;
      return { status: "ok", model: v.message.model, unsupported: items.slice(0, 30).map((u) => ({ text: String(u.text ?? "").slice(0, 300), category: String(u.category ?? "other"), reason: String(u.reason ?? "").slice(0, 300) })) };
    } catch (e) {
      log(`${queue} ${item.id} verifier failed (${e instanceof Error ? e.message.slice(0, 80) : "error"}): not verified`);
      return { status: "error", reason: e instanceof Anthropic.APIError ? `api_${e.status ?? "error"}` : "error" };
    }
  };

  try {
    const system = systemPrompt(kind, item.instructions.rules);
    const messages: BetaMessageParam[] = [{ role: "user", content: [{ type: "text", text: userPayload(kind, item) }] }];
    const base = deps.maxTokens?.(kind);
    let maxTokens: number | undefined;
    // M3 · extends the lease between the runs of one call (Codex retry, Claude fallback); false = stop, spend nothing.
    const heartbeat = async () => {
      try {
        return (await api.extend(queue, item.id)).status === 200;
      } catch {
        return false;
      }
    };

    for (let n = 1; n <= MAX_MODEL_CALLS; n++) {
      // Heartbeat: the lease is ours for 30 more minutes, or the item is gone and nothing is spent.
      // Round 2 (R2-M3): ANY answer but 200 (409, 404, 500, …) or a network error means stop; the model is never called
      // after a failed extend. The item is not failed by us: its lease runs out and the server decides.
      let extStatus = 0;
      try {
        extStatus = (await api.extend(queue, item.id)).status;
      } catch {
        extStatus = 0;
      }
      if (extStatus !== 200) {
        concluded = true;
        log(`${queue} ${item.id} lease not extended (${extStatus || "network"}), stopping`);
        return { state: "gone", attempts: n - 1 };
      }

      // One model call, with backoff on transient provider errors.
      let reply: Awaited<ReturnType<ModelClient["run"]>> | null = null;
      for (let i = 0; ; i++) {
        try {
          reply = await model.run({ kind, system, messages, maxTokens, providers: item.providers, heartbeat });
          break;
        } catch (e) {
          // Codex provider: runs made before this error (a Codex attempt before a Claude API error, or Codex-only runs)
          // are recorded first, at their own outcome (0 €, but every call counts).
          const prior = priorCallsOf(e);
          if (prior.length && (await record(prior.map((c): CallUsage => ({ ...c, attempt: n, call: seq++, outcome: c.outcome ?? "error" })))) === "gone") {
            concluded = true;
            log(`${queue} ${item.id} no longer leased, stopping`);
            return { state: "gone", attempts: n };
          }
          if (e instanceof LeaseLostError) {
            concluded = true;
            log(`${queue} ${item.id} lease not extended between runs, stopping`);
            return { state: "gone", attempts: n };
          }
          if (e instanceof ItemFailedError) {
            // R2-M1 · Codex failed on THIS item (its probe still works): one normal attempt, the server says whether to go on.
            log(`${queue} ${item.id} failed on Codex (${e.reason}), one attempt used`);
            const r = await fail(e.reason, { retry: true });
            return r.state === "FAILED" ? { state: "failed", reason: e.reason, attempts: n } : { state: "requeued", reason: e.reason, attempts: n };
          }
          if (e instanceof ProviderUnavailableError) {
            // Technical (Codex timeout/error, login, binary, limit with no fallback, paused): back to the queue, free.
            log(`${queue} ${item.id} no provider available (${e.reason}), back to the queue${freeOk() ? " (no attempt used)" : ""}`);
            await fail(e.reason, freeOk() ? { retry: true, free: true } : { retry: true });
            return { state: "requeued", reason: e.reason, attempts: n };
          }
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
      // R3-I2 · `call` counts every billed run of THIS claim (attempts and fallback runs): token + call is the key.
      const calls = reply!.calls.map((c: CallTokens, i, all): CallUsage => ({ ...c, attempt: n, call: seq++, outcome: c.outcome ?? (i < all.length - 1 ? "refusal" : outcome) }));
      if ((await record(calls)) === "gone") {
        concluded = true;
        log(`${queue} ${item.id} no longer leased, stopping`);
        return { state: "gone", attempts: n };
      }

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

      // Round 9 (owner decision A) · second pass: when the server's deterministic checks pass, the verifier lists the claims
      // the source does not support; the server applies the policy. An outage never blocks ("error" → not verified).
      const contract = toContract(kind, json!, item);
      const verification = await verify(contract);
      const r = await api.submit(queue, item.id, contract, verification);
      if (r.status === 200 && r.ok) {
        concluded = true;
        log(`${queue} ${item.id} ${kind} ready (call ${n})`);
        return { state: "done", attempts: n };
      }
      if (r.status === 422 && r.retry) {
        log(`${queue} ${item.id} rejected (${(r.issues ?? []).join(",")}), asking again`);
        messages.push(echoOf(message), { role: "user", content: [{ type: "text", text: rejectionNote(r.issues ?? [], r.reasons) }] });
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
    // Codex provider: our own crash is technical, so it uses no attempt (the server caps the free retries).
    // Worker QA 4 · free only in Codex mode with no paid call in this claim; otherwise exactly production ({ retry: true }).
    if (!concluded) await api.fail(queue, item.id, "worker_error", freeOk() ? { retry: true, free: true } : { retry: true }).catch(() => undefined);
  }
}
