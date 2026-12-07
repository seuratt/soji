import type { BetaMessageParam, BetaMessageStreamParams } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { WorkerConfig } from "./config";
import { schemaFor, VERIFIER_SCHEMA } from "./schemas";
import { VERIFIER_SYSTEM } from "./prompts";
import type { CallTokens } from "./model";
import type { AiProvider, TaskKind } from "./types";

/**
 * APP-556 · the request the worker sends, built without the SDK (type imports only), so the eval export (scripts/ai-eval)
 * can write the exact same parameters with no way to call the API.
 */
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];
const KINDS: TaskKind[] = ["JOB_PREP", "MESSAGE", "LETTER", "REVIEW", "LANGUAGE", "CREATE"];

export type Env = Record<string, string | undefined>;
export const num = (v: string | undefined, d: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : d;
};

/**
 * The request settings alone (models, effort, token room, fallbacks), with no key: used by the worker and by the eval export
 * (scripts/ai-eval), so the exported requests are exactly what the worker would send.
 */
export function requestSettings(env: Env = process.env): Pick<WorkerConfig, "models" | "effort" | "maxTokens" | "fallbacks" | "verifier" | "verifierModel"> {
  const effort = Object.fromEntries(
    KINDS.map((k) => {
      const v = (env[`AI_EFFORT_${k}`] ?? env.AI_EFFORT ?? "medium").trim() as Effort;
      return [k, EFFORTS.includes(v) ? v : "medium"];
    }),
  ) as Record<TaskKind, Effort>;
  return {
    models: { cv: env.AI_MODEL_CV?.trim() || "claude-opus-5-5", text: env.AI_MODEL_TEXT?.trim() || "claude-sonnet-5-5" },
    effort,
    // Room for adaptive thinking + the answer: a whole CV in JSON plus thinking needs far more than the answer alone.
    maxTokens: { cv: num(env.AI_MAX_TOKENS_CV, 64_000, 4_000, 128_000), text: num(env.AI_MAX_TOKENS_TEXT, 32_000, 2_000, 64_000) },
    fallbacks: env.AI_FALLBACKS !== "off",
    // Round 9 (owner decision A): ON by default; AI_VERIFIER=off turns it off.
    verifier: env.AI_VERIFIER !== "off",
    verifierModel: env.AI_MODEL_VERIFY?.trim() || "claude-haiku-5-5",
  };
}

export type ModelRequest = {
  kind: TaskKind;
  system: string;
  messages: BetaMessageParam[];
  maxTokens?: number;
  /** Codex provider · the providers the server allows for this item (consent, € cap); absent = the Claude API only. */
  providers?: AiProvider[];
  /** Codex provider · extends the item's lease; false = the item is no longer ours (nothing more may be spent on it). */
  heartbeat?: () => Promise<boolean>;
};

/** Codex provider · the lease could not be extended between runs of one call (Codex retry, Claude fallback): stop. */
export class LeaseLostError extends Error {
  constructor(public readonly calls: CallTokens[] = []) {
    super("lease lost");
  }
}

export const isCvKind = (k: TaskKind) => k === "JOB_PREP" || k === "REVIEW" || k === "LANGUAGE" || k === "CREATE";
export const baseMaxTokens = (cfg: Pick<WorkerConfig, "maxTokens">, k: TaskKind) => (isCvKind(k) ? cfg.maxTokens.cv : cfg.maxTokens.text);

/** Puts a cache breakpoint on the first user block (the person's data), so a re-ask reads it from cache (M8). */
function withDataBreakpoint(messages: BetaMessageParam[]): BetaMessageParam[] {
  if (messages.length < 2) return messages;
  const [first, ...rest] = messages;
  if (!first || first.role !== "user" || !Array.isArray(first.content) || !first.content.length) return messages;
  const content = first.content.map((b, i) => (i === first.content.length - 1 && b.type === "text" ? { ...b, cache_control: { type: "ephemeral" as const } } : b));
  return [{ ...first, content }, ...rest];
}

export function buildParams(cfg: Pick<WorkerConfig, "models" | "effort" | "maxTokens" | "fallbacks">, req: ModelRequest): BetaMessageStreamParams {
  const cv = isCvKind(req.kind);
  const effort: Effort = cfg.effort[req.kind];
  return {
    model: cv ? cfg.models.cv : cfg.models.text,
    max_tokens: req.maxTokens ?? baseMaxTokens(cfg, req.kind),
    thinking: { type: "adaptive" },
    output_config: { effort, format: { type: "json_schema", schema: schemaFor(req.kind) } },
    // Frozen system prompt first, with the breakpoint at its end: rules + schema are read from cache on every later call.
    system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
    messages: withDataBreakpoint(req.messages),
    ...(cfg.fallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  };
}

/**
 * Round 9 (owner decision A) · the verifier's request: Claude Haiku 5.5 (cheapest), effort low, structured output, the
 * frozen system prompt cached; the redacted source and the output go in the user turn as DATA. No thinking, no fallbacks.
 */
export type VerifierRequest = { kind: string; source: string; output: string };
export function buildVerifierParams(cfg: Pick<WorkerConfig, "verifierModel">, req: VerifierRequest): BetaMessageStreamParams {
  return {
    model: cfg.verifierModel,
    // R10 · room for a long list at low effort; a max_tokens stop still reads as "not verified" (never blocks).
    max_tokens: 8_000,
    output_config: { effort: "low", format: { type: "json_schema", schema: VERIFIER_SCHEMA } },
    system: [{ type: "text", text: VERIFIER_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: [{ type: "text", text: JSON.stringify({ kind: req.kind, source: req.source, output: req.output }) }] }],
  };
}
