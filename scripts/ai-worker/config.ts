import type { TaskKind } from "./types";

/**
 * APP-556 · worker settings, from the environment only. The worker refuses to start without ANTHROPIC_API_KEY, the SOJI
 * base URL and the agent key. The Anthropic key is never logged, printed or sent anywhere but the SDK client.
 */
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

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
  /** Items asked per claim (1–3) per queue. */
  batch: number;
  /** Server-side refusal fallbacks (`fallbacks: "default"` + beta header). AI_FALLBACKS=off turns them off. */
  fallbacks: boolean;
};

export class ConfigError extends Error {}

const KINDS: TaskKind[] = ["JOB_PREP", "MESSAGE", "LETTER", "REVIEW", "LANGUAGE", "CREATE"];

export function loadConfig(env: Record<string, string | undefined> = process.env): WorkerConfig {
  const anthropicApiKey = env.ANTHROPIC_API_KEY?.trim() ?? "";
  if (!anthropicApiKey) throw new ConfigError("ANTHROPIC_API_KEY is not set: the AI worker does not start without it.");
  const baseUrl = (env.SOJI_BASE_URL?.trim() ?? "").replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/.test(baseUrl)) throw new ConfigError("SOJI_BASE_URL is not set (e.g. https://hiring.sojistudio.com).");
  const agentKey = env.APP_AGENT_API_KEY?.trim() ?? "";
  if (!agentKey) throw new ConfigError("APP_AGENT_API_KEY is not set: the claim and result routes need it.");
  const effort = Object.fromEntries(
    KINDS.map((k) => {
      const v = (env[`AI_EFFORT_${k}`] ?? env.AI_EFFORT ?? "medium").trim() as Effort;
      return [k, EFFORTS.includes(v) ? v : "medium"];
    }),
  ) as Record<TaskKind, Effort>;
  const num = (v: string | undefined, d: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max ? n : d;
  };
  return {
    anthropicApiKey,
    baseUrl,
    agentKey,
    models: { cv: env.AI_MODEL_CV?.trim() || "claude-opus-5-5", text: env.AI_MODEL_TEXT?.trim() || "claude-sonnet-5-5" },
    effort,
    maxTokens: { cv: num(env.AI_MAX_TOKENS_CV, 32_000, 4_000, 128_000), text: num(env.AI_MAX_TOKENS_TEXT, 16_000, 2_000, 64_000) },
    pollBusyMs: num(env.AI_POLL_BUSY_MS, 5_000, 1_000, 600_000),
    pollIdleMs: num(env.AI_POLL_IDLE_MS, 30_000, 1_000, 3_600_000),
    batch: num(env.AI_BATCH, 2, 1, 3),
    fallbacks: env.AI_FALLBACKS !== "off",
  };
}

/** Safe summary for the start-up log: never the keys. */
export const describeConfig = (c: WorkerConfig) =>
  `base=${c.baseUrl} models=${c.models.cv}/${c.models.text} effort=${JSON.stringify(c.effort)} poll=${c.pollBusyMs}/${c.pollIdleMs}ms batch=${c.batch} fallbacks=${c.fallbacks ? "default" : "off"}`;
