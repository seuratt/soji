/**
 * Codex provider · entry point of the soji-codex runner (soji-codex@.service, User=soji-codex). See codex-wrapper.ts.
 *   npx tsx scripts/ai-worker/codex-runner.ts   # one job on stdin, one result on stdout
 */
import { CODEX_MAX_TIMEOUT_MS } from "./codex-config";
import { directExecutor } from "./codex";
import { handleJob, MAX_JOB_BYTES } from "./codex-wrapper";

async function readStdin(): Promise<string> {
  let buf = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    buf += chunk as string;
    if (buf.length > MAX_JOB_BYTES) break;
  }
  return buf;
}

async function main() {
  const raw = await readStdin();
  // The runner's own environment only (the systemd unit's): CODEX_HOME, HOME, PATH, LANG.
  const exec = directExecutor({ bin: process.env.CODEX_BIN?.trim() || "codex", env: process.env, timeoutCapMs: CODEX_MAX_TIMEOUT_MS });
  const r = await handleJob(raw, exec);
  let op = "?";
  try {
    op = String((JSON.parse(raw) as { op?: unknown }).op ?? "?").slice(0, 10);
  } catch {
    /* refused above */
  }
  console.error(`[soji-codex] op=${op.replace(/[^a-z]/g, "")} code=${r.code ?? "none"}${r.timedOut ? " timeout" : ""}${r.spawnError ? ` error=${r.spawnError.replace(/[^\w: -]/g, "").slice(0, 60)}` : ""}`);
  process.stdout.write(JSON.stringify(r), () => process.exit(0));
}

void main();
