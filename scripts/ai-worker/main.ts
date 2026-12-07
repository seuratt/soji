/**
 * APP-556 · SOJI AI worker (runs on the VPS, never on the website host).
 *   npx tsx scripts/ai-worker/main.ts            # loop forever
 *   npx tsx scripts/ai-worker/main.ts --once     # one claim round, then exit (smoke test)
 * Environment (from the env file systemd reads as root, root:root 600; never passed on a command line): ANTHROPIC_API_KEY, SOJI_BASE_URL, APP_AGENT_API_KEY, and
 * optionally AI_MODEL_CV, AI_MODEL_TEXT, AI_EFFORT[_<KIND>], AI_MAX_TOKENS_CV/TEXT, AI_POLL_BUSY_MS/IDLE_MS, AI_BATCH,
 * AI_FALLBACKS=off. Logs carry ids, kinds and status codes only: never CV text, messages or keys.
 * Codex provider (README.md): AI_PROVIDER=codex runs Codex first, through the soji-codex runner (CODEX_SOCKET; a
 * separate Linux user), with the Claude API only for a Codex usage limit (CODEX_MODEL, CODEX_TIMEOUT_MS,
 * CODEX_COOLDOWN_MS, CODEX_OUTPUT_SCHEMA, CODEX_DISABLE_FEATURES, CODEX_REASONING_EFFORT, CODEX_PROBE); with
 * AI_PROVIDER=codex ANTHROPIC_API_KEY is optional (Codex only, verifier skipped).
 */
import { httpApi } from "./api";
import { ConfigError, describeConfig, loadConfig } from "./config";
import { codexClient, codexPreflight, codexProbe } from "./codex";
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
    // M1 · the start-up check fails closed: the CLI must be able to turn its tools off and the model must see none; the
    // probe reports a model the account cannot use yet (HTTP 400), an expired login or a usage limit.
    let disable = cfg.codex.disableFeatures;
    const check = async () => {
      const pre = await codexPreflight(cfg.codex);
      if (pre.ok) disable = pre.disable;
      return pre;
    };
    const pre = await check();
    const codex = codexClient(cfg.codex, { get disable() { return disable; } });
    // R2-M1 · after an item fails as auth/model, the same no-PII probe decides whether Codex pauses for everyone.
    const probe = () => codexProbe(cfg.codex, { disable });
    const router = routedClient({ codex, anthropic: claude, cooldownMs: cfg.codex.cooldownMs, log, recheck: check, probe, breakerAfter: cfg.codex.breakerAfter });
    // m4 · a failed check starts the worker paused (Codex items wait; Claude-only items still run when there is a key).
    if (!pre.ok) router.pause(pre.kind ?? "error", pre.detail);
    else log(`codex: ${pre.version ?? "version unknown"}, start-up check passed (${pre.disable.length} features off, no tools visible)`);
    model = router;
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
