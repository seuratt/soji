/**
 * Codex provider · entry point of the soji-codex runner (soji-codex@.service, User=soji-codex). See codex-wrapper.ts.
 *   npx tsx scripts/ai-worker/codex-runner.ts   # one job (one JSON line) on stdin, one result on stdout
 */
import { CODEX_MAX_TIMEOUT_MS } from "./codex-config";
import { directExecutor } from "./codex";
import { handleJob, readJobLine } from "./codex-wrapper";

async function main() {
  // R2-m4 · the job is the first line; after it the worker keeps its side open. EOF/close from then on is a hang-up:
  // the run is aborted and its process group killed (spawnRunner, RunOpts.signal).
  const { raw, hangup } = await readJobLine(process.stdin);
  // The runner's own environment only (the systemd unit's): CODEX_HOME, HOME, PATH, LANG.
  const exec = directExecutor({ bin: process.env.CODEX_BIN?.trim() || "codex", env: process.env, timeoutCapMs: CODEX_MAX_TIMEOUT_MS });
  const r = await handleJob(raw, exec, hangup);
  let op = "?";
  try {
    op = String((JSON.parse(raw) as { op?: unknown }).op ?? "?").slice(0, 10);
  } catch {
    /* refused above */
  }
  console.error(`[soji-codex] op=${op.replace(/[^a-z]/g, "")} code=${r.code ?? "none"}${r.timedOut ? " timeout" : ""}${r.spawnError ? ` error=${r.spawnError.replace(/[^\w: -]/g, "").slice(0, 60)}` : ""}`);
  if (hangup.aborted) process.exit(0);
  process.stdout.write(JSON.stringify(r), () => process.exit(0));
}

void main();
