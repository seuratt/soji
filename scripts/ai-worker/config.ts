import { num, requestSettings, type Effort, type Env } from "./params";
import type { TaskKind } from "./types";

export type { Effort } from "./params";
export { requestSettings } from "./params";

/**
 * APP-556 · worker settings, from the environment only. The worker refuses to start without ANTHROPIC_API_KEY, the SOJI
 * base URL and the agent key. The Anthropic key is never logged, printed or sent anywhere but the SDK client.
 */

export type WorkerConfig = {
  anthropicApiKey: string;
  baseUrl: string;
  agentKey: string;
  /** Pedro A1: Opus 5.5 for every CV kind, Sonnet 5.5 for the message and the cover letter. */
  models: { cv: string; text: string };
  effort: Record<TaskKind, Effort>;
  maxTokens: { cv: number; text: number };
  /** Spec §3: check every 5 s while there is work, every 30 s when the queues are empty. */
  pollBusyMs: number;
  pollIdleMs: number;
  /** Items asked per claim (1–3) per queue; default 1. */
  batch: number;
  /** Server-side refusal fallbacks (`fallbacks: "default"` + beta header). AI_FALLBACKS=off turns them off. */
  fallbacks: boolean;
  /** Round 9 · second-pass verifier (Claude Haiku 5.5) after the deterministic checks pass. AI_VERIFIER=off turns it off. */
  verifier: boolean;
  verifierModel: string;
};

export class ConfigError extends Error {}


export function loadConfig(env: Env = process.env): WorkerConfig {
  const anthropicApiKey = env.ANTHROPIC_API_KEY?.trim() ?? "";
  if (!anthropicApiKey) throw new ConfigError("ANTHROPIC_API_KEY is not set: the AI worker does not start without it.");
  const baseUrl = (env.SOJI_BASE_URL?.trim() ?? "").replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/.test(baseUrl)) throw new ConfigError("SOJI_BASE_URL is not set (e.g. https://hiring.sojistudio.com).");
  const agentKey = env.APP_AGENT_API_KEY?.trim() ?? "";
  if (!agentKey) throw new ConfigError("APP_AGENT_API_KEY is not set: the claim and result routes need it.");
  return {
    anthropicApiKey,
    baseUrl,
    agentKey,
    ...requestSettings(env),
    pollBusyMs: num(env.AI_POLL_BUSY_MS, 5_000, 1_000, 600_000),
    pollIdleMs: num(env.AI_POLL_IDLE_MS, 30_000, 1_000, 3_600_000),
    // I5: one item per claim by default, with the lease extended before every model call.
    batch: num(env.AI_BATCH, 1, 1, 3),
  };
}

/** Safe summary for the start-up log: never the keys. */
export const describeConfig = (c: WorkerConfig) =>
  `base=${c.baseUrl} models=${c.models.cv}/${c.models.text} effort=${JSON.stringify(c.effort)} poll=${c.pollBusyMs}/${c.pollIdleMs}ms batch=${c.batch} fallbacks=${c.fallbacks ? "default" : "off"} verifier=${c.verifier ? c.verifierModel : "off"}`;
