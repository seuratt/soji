import { num, type Env } from "./params";

/**
 * Codex provider · the Codex CLI settings, from the environment only (no key of any kind lives here). Kept apart from
 * config.ts so the offline tuning harness (scripts/ai-eval/codex-tune.ts) can load them without touching the Claude
 * API configuration.
 */
export type CodexConfig = {
  /** The Codex CLI binary (PATH lookup when it is a bare name). */
  bin: string;
  /** Model passed with -m; empty = the CLI's default for the logged-in account. Recorded as "codex-<model>". */
  model: string;
  /** Kill the run after this long (ms); a timeout sends the item to the Claude API (or back to the queue). */
  timeoutMs: number;
  /** After a usage/rate limit, an expired login or a missing binary, Codex is not tried again for this long (ms). */
  cooldownMs: number;
  /** Pass the kind's JSON schema with --output-schema (CODEX_OUTPUT_SCHEMA=off leaves it to the prompt alone). */
  outputSchema: boolean;
  /** Codex features turned off for every run (no shell, no apps, no browser…); unknown names are dropped at start-up. */
  disableFeatures: string[];
  /** Optional reasoning effort (-c model_reasoning_effort=…); empty = the CLI default. */
  reasoningEffort: string;
};

export const DEFAULT_CODEX_DISABLE = ["shell_tool", "unified_exec", "apps", "plugins", "browser_use", "computer_use", "image_generation", "hooks", "memories", "multi_agent"];

export function loadCodexConfig(env: Env = process.env): CodexConfig {
  const effort = env.CODEX_REASONING_EFFORT?.trim() ?? "";
  const features = env.CODEX_DISABLE_FEATURES === undefined ? DEFAULT_CODEX_DISABLE : env.CODEX_DISABLE_FEATURES.split(",").map((f) => f.trim()).filter((f) => /^[a-z0-9_]{1,60}$/.test(f));
  return {
    bin: env.CODEX_BIN?.trim() || "codex",
    model: (env.CODEX_MODEL?.trim() ?? "").replace(/[^\w.:-]/g, ""),
    timeoutMs: num(env.CODEX_TIMEOUT_MS, 420_000, 30_000, 1_800_000),
    cooldownMs: num(env.CODEX_COOLDOWN_MS, 1_800_000, 60_000, 86_400_000),
    outputSchema: env.CODEX_OUTPUT_SCHEMA !== "off",
    disableFeatures: features,
    reasoningEffort: ["minimal", "low", "medium", "high", "xhigh"].includes(effort) ? effort : "",
  };
}

