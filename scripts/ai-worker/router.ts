import Anthropic from "@anthropic-ai/sdk";
import { CodexFailure, codexMessage, type CodexFailureKind, type CodexProvider, type PreflightKind, type PreflightResult } from "./codex";
import { ItemFailedError, ProviderUnavailableError, type ModelClient } from "./model";
import { LeaseLostError, type ModelRequest } from "./params";
import type { AiProvider, ClaimOffer } from "./types";

/**
 * Codex provider · AI_PROVIDER=codex: Codex first; the Claude API only for a CONFIRMED Codex usage/rate limit (Pedro, 2026-12-08).
 *
 * Per item the server says which providers are allowed (`providers`: the person's consent and the monthly € cap):
 * - Codex allowed and running → Codex. Its answer is used (usage "codex-<model>", 0 €).
 * - A run that reads as a usage/rate limit → the no-PII probe confirms it first (worker QA 1). Confirmed: Codex pauses for
 *   the cool-down and the item goes to the Claude API when the item allows it and this worker has a usable key (the lease
 *   is extended first). Not confirmed: a free "codex_error" (back to the queue), no pause, no Claude call.
 * - No mixing inside one CALL: a model request is answered by one provider. Once a request has moved to the Claude API,
 *   the same conversation's later calls (re-asks) stay there; the Codex runs made before the switch are still recorded.
 * - Invalid answer after Codex's own retry → a normal "no JSON" attempt (it counts), asked again on Codex.
 * - Timeout or any other Codex error → back to the queue for Codex, without using an attempt (never to the Claude API).
 *   Worker QA 2 · circuit breaker: after CODEX_BREAKER (default 3) such failures in a row on different items, the probe
 *   runs; if it fails, Codex pauses with holdCodex like an expired login.
 * - Missing binary or failed start-up check → Codex pauses for the cool-down and the item goes back to the queue without
 *   using an attempt. R2-M1 · an item run that reads as an expired login or an unusable model runs the no-PII probe first:
 *   only when the probe fails too does Codex pause (and the item go back free); when it works the failure belongs to the
 *   item (context window, content policy...) and it counts as one normal attempt (ItemFailedError), Codex stays on.
 *   While paused (not for a limit) the claim says `holdCodex`, so the server keeps every item Codex may run queued
 *   instead of leasing it. When the cool-down ends the start-up check runs again first.
 * - Worker QA 6 · the Claude API rejecting the key (401/403) marks the Claude API unavailable for this worker (Codex keeps
 *   running); the item goes back free. The worker does not exit in Codex mode.
 * - Items whose consent names only Anthropic go to the Claude API only.
 * The verifier stays on the Claude API (Haiku) and runs only when the item allows the Claude API (process.ts).
 * Log lines carry the kind and the failure class only, never the person's data.
 */
export type PauseKind = "limit" | PreflightKind;
const pauseKindOf = (k: CodexFailureKind): PauseKind | null => (k === "limit" || k === "auth" || k === "missing" || k === "model" ? k : null);
const isKeyRejected = (e: unknown) => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError;

export type RouterDeps = {
  codex: CodexProvider;
  anthropic?: ModelClient;
  cooldownMs: number;
  log?: (l: string) => void;
  now?: () => number;
  /** The start-up check, run again when a non-limit pause ends (Codex comes back only if it passes). */
  recheck?: () => Promise<PreflightResult>;
  /** The no-PII probe (null = it worked). Confirms limit/auth/model readings and backs the circuit breaker. */
  probe?: () => Promise<CodexFailureKind | null>;
  /** Worker QA 2 · consecutive error/timeout results (different items) before the probe decides; default 3. */
  breakerAfter?: number;
};

export type RoutedClient = ModelClient & {
  cooldownUntil(): number;
  pausedFor(): PauseKind | null;
  pause(kind: PauseKind, detail?: string): void;
  /** What to offer on the next claim (runs the start-up check again when a non-limit pause has ended). */
  claimOffer(): Promise<ClaimOffer>;
  /** Whether an item with these providers can be run right now (a batch stops giving work to a paused provider). */
  canServe(providers: AiProvider[] | undefined): boolean;
  /** Worker QA 6 · whether the Claude API was found unusable (key rejected). */
  claudeDown(): boolean;
};

const HINT: Partial<Record<PauseKind, string>> = {
  auth: " (the Codex login expired: log in again as soji-codex, see scripts/ai-worker/README.md)",
  missing: " (the Codex runner does not answer: check soji-codex.socket and CODEX_BIN)",
  model: " (the account cannot use CODEX_MODEL yet, HTTP 400: set another CODEX_MODEL or wait for access)",
  unsafe: " (the installed Codex CLI cannot turn its tools off: Codex refused, update or pin the CLI)",
  error: " (repeated Codex errors and the probe failed too)",
};

export function routedClient(d: RouterDeps): RoutedClient {
  const log = d.log ?? (() => undefined);
  const now = d.now ?? Date.now;
  const anthropic = d.anthropic;
  const breakerAfter = Math.max(1, d.breakerAfter ?? 3);
  let pausedUntil = 0;
  let pausedKind: PauseKind | null = null;
  let claudeOff = false;
  /** Conversations (the request's messages array, the same object across one item's calls) that went to the Claude API. */
  const onClaude = new WeakSet<object>();
  /** Worker QA 2 · conversations whose last Codex result was an error/timeout, in a row (reset by any Codex success). */
  let failStreak = new Set<object>();

  const paused = () => pausedUntil > now();
  const allows = (providers: AiProvider[] | undefined, p: AiProvider) => (providers ?? ["anthropic"]).includes(p);
  const codexUsable = (providers: AiProvider[] | undefined) => allows(providers, "codex") && !paused();
  const claudeOk = () => !!anthropic && !claudeOff;
  /** Claude API for this item: allowed, a usable key, and either the item has no Codex consent or Codex is out for a limit. */
  const claudeUsable = (providers: AiProvider[] | undefined) =>
    claudeOk() && allows(providers, "anthropic") && (!allows(providers, "codex") || (paused() && pausedKind === "limit"));

  const pause = (kind: PauseKind, detail?: string) => {
    pausedUntil = now() + d.cooldownMs;
    pausedKind = kind;
    log(`codex ${kind}${HINT[kind] ?? ""}${detail ? ` [${detail}]` : ""}: Codex paused for ${Math.round(d.cooldownMs / 60_000)} min${kind === "limit" ? (claudeOk() ? ", items with the new consent go to the Claude API" : ", no fallback (Codex only)") : ", Codex items wait in the queue"}`);
  };
  const probe = async (): Promise<CodexFailureKind | null> => {
    try {
      return await d.probe!();
    } catch {
      return "error";
    }
  };
  const keyRejected = (e: unknown, calls: CodexFailure["calls"]) => {
    claudeOff = true;
    log(`claude api key rejected (${(e as { status?: number }).status ?? "?"}): the Claude API is off for this worker, Codex keeps running`);
    return new ProviderUnavailableError("claude_auth", calls);
  };

  const toClaude = async (req: ModelRequest, prior: CodexFailure | null) => {
    onClaude.add(req.messages);
    try {
      const a = await anthropic!.run(req);
      return prior ? { ...a, calls: [...prior.calls, ...a.calls] } : a;
    } catch (e) {
      if (isKeyRejected(e)) throw keyRejected(e, prior?.calls ?? []);
      // The Codex runs are still recorded (process.ts reads priorCalls before handling the Claude API error).
      if (prior?.calls.length && e && typeof e === "object") Object.assign(e, { priorCalls: prior.calls });
      throw e;
    }
  };

  const client: RoutedClient = {
    async run(req) {
      const providers = req.providers;
      if (onClaude.has(req.messages) || !codexUsable(providers)) {
        if (claudeUsable(providers) || (onClaude.has(req.messages) && claudeOk() && allows(providers, "anthropic"))) return toClaude(req, null);
        throw new ProviderUnavailableError(paused() ? `codex_${pausedKind}_paused` : "no_provider");
      }
      let failure: CodexFailure;
      try {
        const r = await d.codex.run(req);
        failStreak = new Set();
        return r;
      } catch (e) {
        if (e instanceof LeaseLostError) throw e;
        failure = e instanceof CodexFailure ? e : new CodexFailure("error", []);
      }
      let kind = failure.kind;
      let pk = pauseKindOf(kind);
      if ((kind === "auth" || kind === "model" || kind === "limit") && d.probe) {
        const probed = await probe();
        if (kind === "limit") {
          // Worker QA 1 · a limit is real only when the probe hits it too; otherwise a free Codex error, nothing paused.
          if (probed !== "limit") {
            log(`codex limit reading on ${req.kind} not confirmed by the probe (${probed ?? "ok"}): back to the queue, no fallback`);
            pk = probed && pauseKindOf(probed) ? pauseKindOf(probed) : null;
            kind = "error";
          }
        } else if (!probed) {
          log(`codex ${kind} on ${req.kind}, but the probe works: this item's attempt counts, Codex stays on`);
          throw new ItemFailedError(`codex_item_${kind}`, failure.calls);
        } else pk = pauseKindOf(probed) ?? pk;
      }
      if (pk) pause(pk);
      if (kind === "limit" && claudeUsable(providers)) {
        // M3 · the Claude call is a new long call: extend the lease first, or spend nothing.
        if (req.heartbeat && !(await req.heartbeat())) throw new LeaseLostError(failure.calls);
        log(`codex limit on ${req.kind}: this request goes to the Claude API (and the rest of this item's calls)`);
        return toClaude(req, failure);
      }
      // A bad answer after Codex's own retry counts as one "no JSON" attempt; the next one is Codex again.
      if (kind === "invalid") return { message: codexMessage(failure.calls.at(-1)?.model ?? "codex-default", failure.lastText ?? ""), json: null, calls: failure.calls };
      // Worker QA 2 · circuit breaker over consecutive error/timeout results on different items.
      if ((kind === "error" || kind === "timeout") && !paused()) {
        failStreak.add(req.messages);
        if (failStreak.size >= breakerAfter && d.probe) {
          failStreak = new Set();
          const probed = await probe();
          if (probed) pause(pauseKindOf(probed) ?? "error", `${breakerAfter} failures in a row, probe ${probed}`);
        }
      }
      // Everything else is technical: back to the queue for Codex, no attempt used.
      throw new ProviderUnavailableError(`codex_${kind}`, failure.calls);
    },
    cooldownUntil: () => pausedUntil,
    pausedFor: () => (paused() ? pausedKind : null),
    pause,
    claudeDown: () => claudeOff,
    canServe: (providers) => codexUsable(providers) || claudeUsable(providers),
    async claimOffer() {
      if (pausedUntil && !paused()) {
        const was = pausedKind;
        pausedUntil = 0;
        pausedKind = null;
        if (was !== "limit" && d.recheck) {
          const pre = await d.recheck();
          if (!pre.ok) pause(pre.kind ?? "error", pre.detail);
          else log(`codex cool-down over (${was}): start-up check passed, Codex back`);
        } else log(`codex cool-down over (${was}): trying Codex again`);
      }
      const claude: AiProvider[] = claudeOk() ? ["anthropic"] : [];
      if (!paused()) return { providers: ["codex", ...claude], holdCodex: false };
      return { providers: claude, holdCodex: pausedKind !== "limit" };
    },
  };
  if (anthropic?.verify)
    client.verify = async (r) => {
      try {
        return await anthropic.verify!(r);
      } catch (e) {
        if (isKeyRejected(e)) claudeOff = true;
        throw e;
      }
    };
  return client;
}
