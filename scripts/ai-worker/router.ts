import { CodexFailure, codexMessage, type CodexFailureKind, type CodexProvider } from "./codex";
import { ProviderUnavailableError, type ModelClient } from "./model";

/**
 * Codex provider · AI_PROVIDER=codex: Codex first, the Claude API as the fallback (Pedro, 2026-12-07).
 * - Codex answers → that answer (usage recorded as "codex-<model>", 0 €).
 * - Codex fails (usage/rate limit, expired login, missing binary, timeout, invalid JSON after one retry, other error) →
 *   the item goes to the Claude API client, which keeps the € cap; the item then stays on the Claude API for the rest of
 *   its calls (re-asks and retries), so one conversation never mixes the two.
 * - Limit, login and binary failures pause Codex for the cool-down (CODEX_COOLDOWN_MS, default 30 min), in memory: in the
 *   meantime every item goes straight to the Claude API, and Codex is tried again once the cool-down is over.
 * - With no ANTHROPIC_API_KEY (Codex only): a failure gives the item back to the queue (ProviderUnavailableError), an
 *   invalid answer goes through the normal "no JSON" path, and the loop claims nothing while Codex is paused.
 * The verifier always stays on the Claude API (Haiku); with no key there is none and the worker submits "skipped".
 * Log lines carry the kind and the failure class only, never the person's data.
 */
const PAUSING: CodexFailureKind[] = ["limit", "auth", "missing"];

export type RouterDeps = { codex: CodexProvider; anthropic?: ModelClient; cooldownMs: number; log?: (l: string) => void; now?: () => number };

export type RoutedClient = ModelClient & { cooldownUntil(): number };

export function routedClient(d: RouterDeps): RoutedClient {
  const log = d.log ?? (() => undefined);
  const now = d.now ?? Date.now;
  let pausedUntil = 0;
  let pausedFor: CodexFailureKind | null = null;
  /** Conversations (the request's messages array, the same object across one item's calls) that already fell back. */
  const onClaude = new WeakSet<object>();
  const anthropic = d.anthropic;

  const client: RoutedClient = {
    async run(req) {
      const t = now();
      if (pausedUntil && t >= pausedUntil) {
        log(`codex cool-down over (${pausedFor}): trying Codex again`);
        pausedUntil = 0;
        pausedFor = null;
      }
      if (pausedUntil > t || onClaude.has(req.messages)) {
        if (!anthropic) throw new ProviderUnavailableError(`codex_${pausedFor ?? "paused"}_cooldown`, true);
        return anthropic.run(req);
      }
      let failure: CodexFailure;
      try {
        return await d.codex.run(req);
      } catch (e) {
        failure = e instanceof CodexFailure ? e : new CodexFailure("error", []);
      }
      const kind = failure.kind;
      if (PAUSING.includes(kind)) {
        pausedUntil = t + d.cooldownMs;
        pausedFor = kind;
        const hint = kind === "auth" ? " (the Codex login expired: run `codex login --device-auth` as the worker user)" : kind === "missing" ? " (CODEX_BIN does not run)" : "";
        log(`codex ${kind}${hint}: Codex paused for ${Math.round(d.cooldownMs / 60_000)} min, ${anthropic ? "items go to the Claude API" : "no fallback (Codex only), claiming nothing"}`);
      }
      if (!anthropic) {
        // Codex only: an invalid answer is a normal "no JSON" attempt (the server counts it); anything else back to the queue.
        if (kind === "invalid") return { message: codexMessage(failure.calls.at(-1)?.model ?? "codex-default", failure.lastText ?? ""), json: null, calls: failure.calls };
        throw new ProviderUnavailableError(`codex_${kind}`, true, failure.calls);
      }
      onClaude.add(req.messages);
      log(`codex ${kind} on ${req.kind}: provider switch, this item goes to the Claude API`);
      try {
        const a = await anthropic.run(req);
        return { ...a, calls: [...failure.calls, ...a.calls] };
      } catch (e) {
        // The Codex runs are still recorded (process.ts reads priorCalls before handling the Claude API error).
        if (failure.calls.length && e && typeof e === "object") Object.assign(e, { priorCalls: failure.calls });
        throw e;
      }
    },
    available: () => !!anthropic || !(pausedUntil > now()),
    cooldownUntil: () => pausedUntil,
  };
  if (anthropic?.verify) client.verify = (r) => anthropic.verify!(r);
  return client;
}
