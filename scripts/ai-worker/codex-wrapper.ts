/**
 * Codex provider · the soji-codex runner (Pedro, 2026-12-08: Codex runs as a SEPARATE Linux user).
 *
 * Started by systemd once per connection on /run/soji-codex/codex.sock (ops/world-vps/soji-codex.socket, Accept=yes;
 * soji-codex@.service runs it as User=soji-codex with stdin/stdout = the connection). It reads ONE job (JSON) from stdin,
 * checks every field, runs it with the direct executor and writes ONE result (JSON) to stdout, then exits.
 *
 * - The environment is the unit's own (CODEX_HOME/HOME = /var/lib/soji-codex/home, mode 700, PATH, LANG): the worker's env
 *   file is never read here and the job carries no environment, binary or path, so nothing of the worker can reach Codex.
 * - The binary comes from this unit's CODEX_BIN (default "codex"), the temp dirs live under this user's private tmp.
 * - Nothing about the job is logged: stderr (the journal) gets one line with the operation and the exit code only.
 * The entry point is codex-runner.ts (this file holds the testable part).
 */
import { CODEX_MAX_TIMEOUT_MS } from "./codex-config";
import type { CodexExecutor, CodexJob, CodexJobResult } from "./codex";

export const MAX_JOB_BYTES = 4 * 1024 * 1024;
const MAX_PROMPT_CHARS = 2_000_000;
const MAX_SCHEMA_CHARS = 200_000;
const EFFORTS = ["", "minimal", "low", "medium", "high", "xhigh"];

export class JobError extends Error {}

/** Validates a job from the socket. Anything unexpected is refused: this is the boundary between the two users. */
export function parseJob(raw: string): CodexJob {
  if (raw.length > MAX_JOB_BYTES) throw new JobError("job too large");
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new JobError("job is not JSON");
  }
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new JobError("job is not an object");
  const model = (): string => {
    const m = j.model ?? "";
    if (typeof m !== "string" || !/^[\w.:-]{0,60}$/.test(m)) throw new JobError("bad model");
    return m;
  };
  const disable = (): string[] => {
    const d = j.disable;
    if (!Array.isArray(d) || d.length > 200 || !d.every((f) => typeof f === "string" && /^[a-z0-9_]{1,60}$/.test(f))) throw new JobError("bad feature list");
    return d as string[];
  };
  switch (j.op) {
    case "version":
      return { op: "version" };
    case "features":
      return { op: "features" };
    case "tools":
      return { op: "tools", model: model(), disable: disable() };
    case "exec": {
      if (typeof j.prompt !== "string" || !j.prompt || j.prompt.length > MAX_PROMPT_CHARS) throw new JobError("bad prompt");
      const schema = j.schema ?? null;
      if (schema !== null && (typeof schema !== "object" || Array.isArray(schema) || JSON.stringify(schema).length > MAX_SCHEMA_CHARS)) throw new JobError("bad schema");
      const effort = j.effort ?? "";
      if (typeof effort !== "string" || !EFFORTS.includes(effort)) throw new JobError("bad effort");
      const t = Number(j.timeoutMs);
      if (!Number.isFinite(t) || t <= 0) throw new JobError("bad timeout");
      return { op: "exec", prompt: j.prompt, schema: schema as Record<string, unknown> | null, model: model(), effort, disable: disable(), timeoutMs: Math.min(Math.max(t, 1_000), CODEX_MAX_TIMEOUT_MS) };
    }
    default:
      throw new JobError("unknown op");
  }
}

/** One job in, one result out. A refused job answers as an error the worker classifies as "error" (never "missing"). */
export async function handleJob(raw: string, exec: CodexExecutor): Promise<CodexJobResult> {
  let job: CodexJob;
  try {
    job = parseJob(raw);
  } catch (e) {
    return { code: null, stdout: "", stderr: "", timedOut: false, spawnError: `refused: ${e instanceof JobError ? e.message : "bad job"}`, answer: "" };
  }
  return exec(job);
}
