import { num, type Env } from "./params";

/**
 * Codex provider · the Codex CLI settings, from the environment only (no key of any kind lives here). Kept apart from
 * config.ts so the offline tuning harness (scripts/ai-eval/codex-tune.ts) and the isolated runner
 * (codex-wrapper.ts, user soji-codex) can load them without touching the Claude API configuration.
 */
export type CodexConfig = {
  /** The Codex CLI binary (PATH lookup when it is a bare name). Used where Codex is spawned (wrapper or direct mode). */
  bin: string;
  /** Model; empty = the CLI's default for the logged-in account. Recorded as "codex-<model>". */
  model: string;
  /** Kill the run after this long (ms), at most 10 min so a Codex try, its retry and the lease all fit. */
  timeoutMs: number;
  /** After a usage/rate limit, an expired login, a missing binary or a failed start-up check, Codex pauses this long (ms). */
  cooldownMs: number;
  /** Pass the kind's JSON schema with --output-schema (CODEX_OUTPUT_SCHEMA=off leaves it to the prompt alone). */
  outputSchema: boolean;
  /** Extra Codex features to turn off on every run (on top of every tool-like feature the CLI reports as enabled). */
  disableFeatures: string[];
  /** Optional reasoning effort (-c model_reasoning_effort=…); empty = the CLI default. */
  reasoningEffort: string;
  /**
   * Isolation (Pedro, 2026-12-08): the unix socket of the soji-codex runner (ops/world-vps/soji-codex.socket). Set → every
   * run goes through it and executes as the separate user soji-codex. Empty → Codex is spawned by this process (local
   * development and the tuning harness only; a production worker refuses to start that way).
   */
  socket: string;
  /** One tiny real Codex run at start-up, so a model the account cannot use yet (HTTP 400) is reported before any item. */
  probe: boolean;
  /** Worker QA 2 · consecutive Codex error/timeout results (different items) before the probe decides on a pause (CODEX_BREAKER). */
  breakerAfter: number;
};

/** Must be known to the installed CLI and are always turned off: without them the agent could run commands. */
export const REQUIRED_CODEX_DISABLE = ["shell_tool", "unified_exec"];
export const DEFAULT_CODEX_DISABLE = [
  ...REQUIRED_CODEX_DISABLE, "unified_exec_tty", "apps", "plugins", "remote_plugin", "browser_use", "browser_use_external", "browser_use_full_cdp_access",
  "browser_annotation_api", "in_app_browser", "computer_use", "image_generation", "view_image", "js_repl", "code_mode", "code_mode_host", "code_mode_only",
  "standalone_web_search", "search_tool", "hooks", "memories", "multi_agent", "multi_agent_v2", "goals", "sleep_tool", "skill_search",
  "skill_mcp_dependency_install", "tool_suggest", "workspace_dependencies", "in_app_local_automation", "incremental_tools", "incremental_tools_legacy",
  "incremental_tools_legacy_gcp", "request_permissions_tool",
];
export const CODEX_MAX_TIMEOUT_MS = 600_000;

export function loadCodexConfig(env: Env = process.env): CodexConfig {
  const effort = env.CODEX_REASONING_EFFORT?.trim() ?? "";
  const extra = (env.CODEX_DISABLE_FEATURES ?? "").split(",").map((f) => f.trim()).filter((f) => /^[a-z0-9_]{1,60}$/.test(f));
  return {
    bin: env.CODEX_BIN?.trim() || "codex",
    // R2-m5 · starts with a letter/digit (never a flag), at most 60 chars; anything else = the CLI's default model.
    model: /^[A-Za-z0-9][\w.:-]{0,59}$/.test(env.CODEX_MODEL?.trim() ?? "") ? env.CODEX_MODEL!.trim() : "",
    timeoutMs: num(env.CODEX_TIMEOUT_MS, 420_000, 30_000, CODEX_MAX_TIMEOUT_MS),
    cooldownMs: num(env.CODEX_COOLDOWN_MS, 1_800_000, 60_000, 86_400_000),
    outputSchema: env.CODEX_OUTPUT_SCHEMA !== "off",
    disableFeatures: [...new Set([...DEFAULT_CODEX_DISABLE, ...extra])],
    reasoningEffort: ["minimal", "low", "medium", "high", "xhigh"].includes(effort) ? effort : "",
    socket: env.CODEX_SOCKET?.trim() ?? "",
    probe: env.CODEX_PROBE !== "off",
    breakerAfter: num(env.CODEX_BREAKER, 3, 1, 50),
  };
}
