import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam, BetaMessage, BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { WorkerConfig } from "./config";
import { buildParams, buildVerifierParams, LeaseLostError, type ModelRequest, type VerifierRequest } from "./params";
import type { AiProvider, CallUsage, ClaimOffer } from "./types";

export { baseMaxTokens, buildParams, isCvKind, LeaseLostError, type ModelRequest } from "./params";

/**
 * APP-556 · the only code that talks to Anthropic. One request per attempt with the official SDK:
 * - Claude Opus 5.5 for CV kinds, Claude Sonnet 5.5 for the message and the cover letter (Pedro A1);
 * - adaptive thinking, `output_config.effort` (medium unless AI_EFFORT_<KIND> says otherwise) and structured outputs
 *   (`output_config.format` with the kind's JSON schema);
 * - prompt caching: the frozen system prompt carries the cache breakpoint, the person's data comes after it;
 * - streaming with `finalMessage()` (long CVs, no HTTP timeouts);
 * - server-side refusal fallbacks: `fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta header.
 * Tests replace it with a fake `ModelClient`; nothing here runs without a real key.
 */
/** One billed model run inside a response (with server-side fallback, a request can carry several: usage.iterations). */
export type CallTokens = Omit<CallUsage, "attempt" | "outcome"> & {
  /** Codex provider: the outcome of a run that came BEFORE the answer (invalid JSON, limit, timeout); the worker keeps it. */
  outcome?: CallUsage["outcome"];
};
export type ModelReply = {
  message: BetaMessage;
  /** The structured answer (the text after the last fallback boundary, parsed as JSON), or null. */
  json: Record<string, unknown> | null;
  /** Every billed run of this request, the last one being the model that produced the answer. */
  calls: CallTokens[];
};
export interface ModelClient {
  run(req: ModelRequest): Promise<ModelReply>;
  /** Round 9 · the second-pass verifier (Claude Haiku 5.5). Optional: without it the worker submits "skipped". */
  verify?(req: VerifierRequest): Promise<ModelReply>;
  /** Codex provider · what the next claim offers (providers, holdCodex); absent = the Claude-only worker. */
  claimOffer?(): Promise<ClaimOffer>;
  /** Codex provider · whether an item with these providers can run now; false = give it back (free) unstarted. */
  canServe?(providers: AiProvider[] | undefined): boolean;
}

/**
 * Codex provider · a technical failure: no provider could run this item now (Codex timeout or error, expired login, missing
 * binary, usage limit with no fallback, Codex paused). The item goes back to the queue WITHOUT using one of the person's
 * attempts (fail mode `free`, Pedro 2026-12-08); `calls` are the runs already made (recorded, 0 €).
 */
export class ProviderUnavailableError extends Error {
  constructor(
    public readonly reason: string,
    public readonly calls: CallTokens[] = [],
  ) {
    super(`provider unavailable: ${reason}`);
  }
}
/** Runs made before an error (Codex runs before a Claude API error, or a ProviderUnavailableError's own). */
/**
 * Codex provider (R2-M1) · this item failed on Codex for a reason that belongs to the item (the no-PII probe still works:
 * context window, content policy...): ONE normal attempt is used (not free), and the server decides whether to go on.
 */
export class ItemFailedError extends ProviderUnavailableError {}

export function priorCallsOf(e: unknown): CallTokens[] {
  const c = e instanceof ProviderUnavailableError || e instanceof LeaseLostError ? e.calls : (e as { priorCalls?: unknown } | null)?.priorCalls;
  return Array.isArray(c) ? (c as CallTokens[]) : [];
}

type RawUsage = { model?: string | null; input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
/**
 * I2 · every billed run: `usage.iterations` when present (a refused primary model and the fallback that answered are both
 * billed), else the top-level usage.
 */
export function usageOf(message: BetaMessage): CallTokens[] {
  const one = (u: RawUsage): CallTokens => ({
    model: u.model || message.model,
    inputTokens: u.input_tokens ?? 0,
    outputTokens: u.output_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  });
  const it = (message.usage as unknown as { iterations?: RawUsage[] | null }).iterations;
  return Array.isArray(it) && it.length ? it.map(one) : [one(message.usage as unknown as RawUsage)];
}

const lastFallback = (content: BetaMessage["content"]) => content.map((b) => b.type).lastIndexOf("fallback");

const parseObject = (text: string): Record<string, unknown> | null => {
  if (!text.trim()) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
/**
 * R2-I3 · the answer is EVERY text block in order, joined: on a mid-answer fallback the next model continues the partial
 * text it was given (claude-api skill, refusals and fallback), so the JSON spans the boundary. If that does not parse
 * (the fallback happened before any usable output), the text after the last boundary alone is tried.
 */
export function jsonOf(message: BetaMessage): Record<string, unknown> | null {
  const text = (blocks: BetaMessage["content"]) => blocks.map((b) => (b.type === "text" ? b.text : "")).join("");
  return parseObject(text(message.content)) ?? parseObject(text(message.content.slice(lastFallback(message.content) + 1)));
}

/**
 * The assistant turn echoed back on a re-ask: thinking blocks of a model that declined before a fallback are dropped
 * (they belong to another model and cannot be replayed), everything from the last boundary on is kept as returned.
 */
export function echoOf(message: BetaMessage): BetaMessageParam {
  const cut = lastFallback(message.content);
  const content = message.content.filter((b, i) => i >= cut || (b.type !== "thinking" && b.type !== "redacted_thinking"));
  return { role: "assistant", content: content as unknown as BetaContentBlockParam[] };
}

/** The real client. The key is passed in from the environment and never logged. */
export function anthropicClient(cfg: WorkerConfig): ModelClient {
  // The SDK retries 408/409/429/5xx and connection errors twice by itself; the worker adds its own backoff on top.
  const client = new Anthropic({ apiKey: cfg.anthropicApiKey, maxRetries: 2, timeout: 10 * 60_000 });
  return {
    async run(req) {
      const message = await client.beta.messages.stream(buildParams(cfg, req)).finalMessage();
      return { message, json: jsonOf(message), calls: usageOf(message) };
    },
    async verify(req) {
      const message = await client.beta.messages.stream(buildVerifierParams(cfg, req)).finalMessage();
      return { message, json: jsonOf(message), calls: usageOf(message) };
    },
  };
}
