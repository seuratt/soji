import { CodexFailure, codexMessage, type CodexFailureKind, type CodexProvider, type PreflightKind, type PreflightResult } from "./codex";
import { ItemFailedError, ProviderUnavailableError, type ModelClient } from "./model";
import { LeaseLostError, type ModelRequest } from "./params";
import type { AiProvider, ClaimOffer } from "./types";

/**
 * Codex provider · AI_PROVIDER=codex: Codex first; the Claude API only for a Codex usage/rate limit (Pedro, 2026-12-08).
 *
 * Per item the server says which providers are allowed (`providers`: the person's consent and the monthly € cap):
 * - Codex allowed and running → Codex. Its answer is used (usage "codex-<model>", 0 €).
 * - Codex usage/rate limit → Codex pauses for the cool-down; the item goes to the Claude API when the item allows it and
 *   this worker has a key (the lease is extended first), and stays there for the rest of its calls (one conversation never
 *   mixes the two). Otherwise it goes back to the queue without using an attempt.
 * - Invalid answer after Codex's own retry → a normal "no JSON" attempt (it counts), asked again on Codex.
 * - Timeout or any other Codex error → back to the queue for Codex, without using an attempt (never to the Claude API).
 * - Missing binary or failed start-up check → Codex pauses for the cool-down and the item goes back to the queue without
 *   using an attempt. R2-M1 · an item run that reads as an expired login or an unusable model runs the no-PII probe first:
 *   only when the probe fails too does Codex pause (and the item go back free); when it works the failure belongs to the
 *   item (context window, content policy...) and it counts as one normal attempt (ItemFailedError), Codex stays on.
 *   Paused: while paused the claim says `holdCodex`, so the server keeps every item
 *   Codex may run queued instead of leasing it. When the cool-down ends the start-up check runs again first.
 * - Items whose consent names only Anthropic (the consent text before OpenAI was added) go to the Claude API only.
 * The verifier stays on the Claude API (Haiku) and runs only when the item allows the Claude API (process.ts).
 * Log lines carry the kind and the failure class only, never the person's data.
 */
export type PauseKind = "limit" | PreflightKind;
const pauseKindOf = (k: CodexFailureKind): PauseKind | null => (k === "limit" || k === "auth" || k === "missing" || k === "model" ? k : null);

export type RouterDeps = {
  codex: CodexProvider;
  anthropic?: ModelClient;
  cooldownMs: number;
  log?: (l: string) => void;
  now?: () => number;
  /** The start-up check, run again when a non-limit pause ends (Codex comes back only if it passes). */
  recheck?: () => Promise<PreflightResult>;
  /** R2-M1 · the no-PII probe (null = it worked). Without it an auth/model item failure pauses Codex as before. */
  probe?: () => Promise<CodexFailureKind | null>;
};

export type RoutedClient = ModelClient & {
  cooldownUntil(): number;
  pausedFor(): PauseKind | null;
  pause(kind: PauseKind, detail?: string): void;
  /** What to offer on the next claim (runs the start-up check again when a non-limit pause has ended). */
  claimOffer(): Promise<ClaimOffer>;
  /** Whether an item with these providers can be run right now (a batch stops giving work to a paused provider). */
  canServe(providers: AiProvider[] | undefined): boolean;
};

const HINT: Partial<Record<PauseKind, string>> = {
  auth: " (the Codex login expired: log in again as soji-codex, see scripts/ai-worker/README.md)",
  missing: " (the Codex runner does not answer: check soji-codex.socket and CODEX_BIN)",
  model: " (the account cannot use CODEX_MODEL yet, HTTP 400: set another CODEX_MODEL or wait for access)",
  unsafe: " (the installed Codex CLI cannot turn its tools off: Codex refused, update or pin the CLI)",
};

export function routedClient(d: RouterDeps): RoutedClient {
  const log = d.log ?? (() => undefined);
  const now = d.now ?? Date.now;
  const anthropic = d.anthropic;
  let pausedUntil = 0;
  let pausedKind: PauseKind | null = null;
  /** Conversations (the request's messages array, the same object across one item's calls) that went to the Claude API. */
  const onClaude = new WeakSet<object>();

  const paused = () => pausedUntil > now();
  const allows = (providers: AiProvider[] | undefined, p: AiProvider) => (providers ?? ["anthropic"]).includes(p);
  const codexUsable = (providers: AiProvider[] | undefined) => allows(providers, "codex") && !paused();
  /** Claude API for this item: allowed, a key, and either the item has no Codex consent or Codex is out for a limit. */
  const claudeUsable = (providers: AiProvider[] | undefined) =>
    !!anthropic && allows(providers, "anthropic") && (!allows(providers, "codex") || (paused() && pausedKind === "limit"));

  const pause = (kind: PauseKind, detail?: string) => {
    pausedUntil = now() + d.cooldownMs;
    pausedKind = kind;
    log(`codex ${kind}${HINT[kind] ?? ""}${detail ? ` [${detail}]` : ""}: Codex paused for ${Math.round(d.cooldownMs / 60_000)} min${kind === "limit" ? (anthropic ? ", items with the new consent go to the Claude API" : ", no fallback (Codex only)") : ", Codex items wait in the queue"}`);
  };

  const toClaude = async (req: ModelRequest, prior: CodexFailure | null) => {
    onClaude.add(req.messages);
    try {
      const a = await anthropic!.run(req);
      return prior ? { ...a, calls: [...prior.calls, ...a.calls] } : a;
    } catch (e) {
      // The Codex runs are still recorded (process.ts reads priorCalls before handling the Claude API error).
      if (prior?.calls.length && e && typeof e === "object") Object.assign(e, { priorCalls: prior.calls });
      throw e;
    }
  };

  const client: RoutedClient = {
    async run(req) {
      const providers = req.providers;
      if (onClaude.has(req.messages) || !codexUsable(providers)) {
        if (claudeUsable(providers) || (onClaude.has(req.messages) && anthropic && allows(providers, "anthropic"))) return toClaude(req, null);
        throw new ProviderUnavailableError(paused() ? `codex_${pausedKind}_paused` : "no_provider");
      }
      let failure: CodexFailure;
      try {
        return await d.codex.run(req);
      } catch (e) {
        if (e instanceof LeaseLostError) throw e;
        failure = e instanceof CodexFailure ? e : new CodexFailure("error", []);
      }
      const kind = failure.kind;
      let pk = pauseKindOf(kind);
      if ((kind === "auth" || kind === "model") && d.probe) {
        let probed: CodexFailureKind | null;
        try {
          probed = await d.probe();
        } catch {
          probed = "error";
        }
        if (!probed) {
          log(`codex ${kind} on ${req.kind}, but the probe works: this item's attempt counts, Codex stays on`);
          throw new ItemFailedError(`codex_item_${kind}`, failure.calls);
        }
        pk = pauseKindOf(probed) ?? pk;
      }
      if (pk) pause(pk);
      if (kind === "limit" && claudeUsable(providers)) {
        // M3 · the Claude call is a new long call: extend the lease first, or spend nothing.
        if (req.heartbeat && !(await req.heartbeat())) throw new LeaseLostError(failure.calls);
        log(`codex limit on ${req.kind}: this item goes to the Claude API`);
        return toClaude(req, failure);
      }
      // A bad answer after Codex's own retry counts as one "no JSON" attempt; the next one is Codex again.
      if (kind === "invalid") return { message: codexMessage(failure.calls.at(-1)?.model ?? "codex-default", failure.lastText ?? ""), json: null, calls: failure.calls };
      // Everything else is technical: back to the queue for Codex, no attempt used.
      throw new ProviderUnavailableError(`codex_${kind}`, failure.calls);
    },
    cooldownUntil: () => pausedUntil,
    pausedFor: () => (paused() ? pausedKind : null),
    pause,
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
      const claude: AiProvider[] = anthropic ? ["anthropic"] : [];
      if (!paused()) return { providers: ["codex", ...claude], holdCodex: false };
      return { providers: claude, holdCodex: pausedKind !== "limit" };
    },
  };
  if (anthropic?.verify) client.verify = (r) => anthropic.verify!(r);
  return client;
}
