/**
 * APP-556 · SOJI AI worker (runs on the VPS, never on the website host).
 *   npx tsx scripts/ai-worker/main.ts            # loop forever
 *   npx tsx scripts/ai-worker/main.ts --once     # one claim round, then exit (smoke test)
 * Environment (from the env file systemd reads as root, root:root 600; never passed on a command line): ANTHROPIC_API_KEY, SOJI_BASE_URL, APP_AGENT_API_KEY, and
 * optionally AI_MODEL_CV, AI_MODEL_TEXT, AI_EFFORT[_<KIND>], AI_MAX_TOKENS_CV/TEXT, AI_POLL_BUSY_MS/IDLE_MS, AI_BATCH,
 * AI_FALLBACKS=off. Logs carry ids, kinds and status codes only: never CV text, messages or keys.
 * Codex provider (README.md): AI_PROVIDER=codex runs Codex first (CODEX_BIN, CODEX_MODEL, CODEX_TIMEOUT_MS,
 * CODEX_COOLDOWN_MS, CODEX_OUTPUT_SCHEMA, CODEX_DISABLE_FEATURES, CODEX_REASONING_EFFORT) with the Claude API as the
 * fallback; with AI_PROVIDER=codex ANTHROPIC_API_KEY is optional (Codex only, verifier skipped).
 */
import { httpApi } from "./api";
import { ConfigError, describeConfig, loadConfig } from "./config";
import { codexClient, codexPreflight } from "./codex";
import { anthropicClient, baseMaxTokens, type ModelClient } from "./model";
import { routedClient } from "./router";
import { FatalWorkerError } from "./process";
import { runForever, runOnce } from "./worker";

async function main() {
  let cfg;
  try {
    cfg = loadConfig();
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(`[ai-worker] ${e.message}`);
      process.exit(2);
    }
    throw e;
  }
  const log = (l: string) => console.log(`[ai-worker] ${new Date().toISOString()} ${l}`);
  log(`starting: ${describeConfig(cfg)}`);
  const claude = cfg.anthropicApiKey ? anthropicClient(cfg) : undefined;
  let model: ModelClient = claude!;
  if (cfg.provider === "codex") {
    // Offline check only (no prompt, no login): the binary runs, and the features to turn off exist in this version.
    const pre = await codexPreflight(cfg.codex);
    if (!pre.ok) log(`codex: CODEX_BIN does not run; every item ${claude ? "goes to the Claude API" : "waits (Codex only)"} until it does`);
    else log(`codex: ${pre.version ?? "version unknown"}${pre.dropped.length ? `, unknown features not passed: ${pre.dropped.join(",")}` : ""}`);
    model = routedClient({ codex: codexClient(cfg.codex, { disable: pre.disable }), anthropic: claude, cooldownMs: cfg.codex.cooldownMs, log });
  }
  const deps = { api: httpApi(cfg.baseUrl, cfg.agentKey), model, batch: cfg.batch, pollBusyMs: cfg.pollBusyMs, pollIdleMs: cfg.pollIdleMs, log, verifier: cfg.verifier, maxTokens: (k: Parameters<typeof baseMaxTokens>[1]) => baseMaxTokens(cfg, k) };
  const stop = new AbortController();
  for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => stop.abort());
  try {
    if (process.argv.includes("--once")) log(`once: ${JSON.stringify(await runOnce(deps))}`);
    else await runForever(deps, stop.signal);
  } catch (e) {
    if (e instanceof FatalWorkerError) {
      console.error(`[ai-worker] ${e.message}`);
      process.exit(3);
    }
    throw e;
  }
}

void main();
