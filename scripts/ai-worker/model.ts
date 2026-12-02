import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessage, BetaMessageParam, BetaMessageStreamParams } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { Effort, WorkerConfig } from "./config";
import type { CallUsage, TaskKind } from "./types";
import { schemaFor } from "./schemas";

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
export type ModelRequest = { kind: TaskKind; system: string; messages: BetaMessageParam[]; maxTokens?: number };
export type ModelReply = {
  message: BetaMessage;
  /** The structured answer (first text block parsed as JSON), or null when there is none or it does not parse. */
  json: Record<string, unknown> | null;
  usage: Omit<CallUsage, "attempt" | "outcome">;
};
export interface ModelClient {
  run(req: ModelRequest): Promise<ModelReply>;
}

export const isCvKind = (k: TaskKind) => k === "JOB_PREP" || k === "REVIEW" || k === "LANGUAGE" || k === "CREATE";

export function buildParams(cfg: Pick<WorkerConfig, "models" | "effort" | "maxTokens" | "fallbacks">, req: ModelRequest): BetaMessageStreamParams {
  const cv = isCvKind(req.kind);
  const effort: Effort = cfg.effort[req.kind];
  return {
    model: cv ? cfg.models.cv : cfg.models.text,
    max_tokens: req.maxTokens ?? (cv ? cfg.maxTokens.cv : cfg.maxTokens.text),
    thinking: { type: "adaptive" },
    output_config: { effort, format: { type: "json_schema", schema: schemaFor(req.kind) } },
    // Frozen system prompt first, with the breakpoint at its end: rules + schema are read from cache on every later call.
    system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
    messages: req.messages,
    ...(cfg.fallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  };
}

export function usageOf(message: BetaMessage): ModelReply["usage"] {
  const u = message.usage;
  return {
    model: message.model,
    inputTokens: u.input_tokens ?? 0,
    outputTokens: u.output_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  };
}

export function jsonOf(message: BetaMessage): Record<string, unknown> | null {
  const text = message.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") return null;
  try {
    const v = JSON.parse(text.text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The real client. The key is passed in from the environment and never logged. */
export function anthropicClient(cfg: WorkerConfig): ModelClient {
  // The SDK retries 408/409/429/5xx and connection errors twice by itself; the worker adds its own backoff on top.
  const client = new Anthropic({ apiKey: cfg.anthropicApiKey, maxRetries: 2, timeout: 10 * 60_000 });
  return {
    async run(req) {
      const message = await client.beta.messages.stream(buildParams(cfg, req)).finalMessage();
      return { message, json: jsonOf(message), usage: usageOf(message) };
    },
  };
}
