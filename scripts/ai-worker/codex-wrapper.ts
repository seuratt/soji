/**
 * Codex provider · the soji-codex runner (Pedro, 2026-12-08: Codex runs as a SEPARATE Linux user).
 *
 * Started by systemd once per connection on /run/soji-codex/codex.sock (ops/world-vps/soji-codex.socket, Accept=yes;
 * soji-codex@.service runs it as User=soji-codex with stdin/stdout = the connection). It reads ONE job (one JSON line) from
 * stdin, checks every field, runs it with the direct executor and writes ONE result (JSON) to stdout, then exits.
 * - R2-M2 · the feature list is the runner's own: a job must name shell_tool and unified_exec (or it is refused), and the
 *   list actually used is the job's PLUS DEFAULT_CODEX_DISABLE PLUS every tool-like feature this CLI reports as enabled
 *   (from its own `features list`), so a worker can never turn a tool back on by sending a shorter list.
 * - R2-m4 · the worker keeps the connection open while the run lasts; a hang-up (EOF/close on stdin after the job line)
 *   aborts the run and kills its process group.
 *
 * - The environment is the unit's own (CODEX_HOME/HOME = /var/lib/soji-codex/home, mode 700, PATH, LANG): the worker's env
 *   file is never read here and the job carries no environment, binary or path, so nothing of the worker can reach Codex.
 * - The binary comes from this unit's CODEX_BIN (default "codex"), the temp dirs live under this user's private tmp.
 * - Nothing about the job is logged: stderr (the journal) gets one line with the operation and the exit code only.
 * The entry point is codex-runner.ts (this file holds the testable part).
 */
import { CODEX_MAX_TIMEOUT_MS, REQUIRED_CODEX_DISABLE } from "./codex-config";
import { safeDisable, type CodexExecutor, type CodexJob, type CodexJobResult } from "./codex";

export const MAX_JOB_BYTES = 4 * 1024 * 1024;
const MAX_PROMPT_CHARS = 2_000_000;
const MAX_SCHEMA_CHARS = 200_000;
const EFFORTS = ["", "minimal", "low", "medium", "high", "xhigh"];
/** R2-m5 · a model name starts with a letter or digit (never "-", so it can never read as a flag), at most 60 chars. */
export const MODEL_RE = /^[A-Za-z0-9][\w.:-]{0,59}$/;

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
    if (typeof m !== "string" || (m !== "" && !MODEL_RE.test(m))) throw new JobError("bad model");
    return m;
  };
  const disable = (): string[] => {
    const d = j.disable;
    if (!Array.isArray(d) || d.length > 200 || !d.every((f) => typeof f === "string" && /^[a-z0-9_]{1,60}$/.test(f))) throw new JobError("bad feature list");
    if (!REQUIRED_CODEX_DISABLE.every((r) => d.includes(r))) throw new JobError("feature list lacks shell_tool/unified_exec");
    return d as string[];
  };
  switch (j.op) {
    case "version":
      return { op: "version" };
    case "features":
      return { op: "features" };
    case "tools": {
      const effort = j.effort ?? "";
      if (typeof effort !== "string" || !EFFORTS.includes(effort)) throw new JobError("bad effort");
      return { op: "tools", model: model(), effort, disable: disable() };
    }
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

const refused = (why: string): CodexJobResult => ({ code: null, stdout: "", stderr: "", timedOut: false, spawnError: `refused: ${why}`, answer: "" });

/**
 * One job in, one result out. A refused job answers as an error the worker classifies as "error" (never "missing").
 * exec/tools jobs first run this CLI's `features list` and use the runner's own list (safeDisable), never the job's alone.
 */
export async function handleJob(raw: string, exec: CodexExecutor, signal?: AbortSignal): Promise<CodexJobResult> {
  let job: CodexJob;
  try {
    job = parseJob(raw);
  } catch (e) {
    return refused(e instanceof JobError ? e.message : "bad job");
  }
  if (job.op === "exec" || job.op === "tools") {
    const f = await exec({ op: "features" }, signal);
    if (f.spawnError || f.code !== 0) return refused("features list failed");
    try {
      job = { ...job, disable: safeDisable(job.disable, f.stdout) };
    } catch (e) {
      return refused((e as Error).message.slice(0, 80));
    }
  }
  return exec(job, signal);
}

/**
 * Reads the job line from the connection (stdin). Resolves at the first "\n" (or at EOF for an old client that half-closes
 * without one). The returned signal aborts when the connection ends or closes AFTER the job line: the worker hung up.
 */
export function readJobLine(input: NodeJS.ReadableStream): Promise<{ raw: string; hangup: AbortSignal }> {
  const ac = new AbortController();
  return new Promise((resolve) => {
    let buf = "";
    let got = false;
    const deliver = (raw: string) => {
      if (got) return;
      got = true;
      resolve({ raw, hangup: ac.signal });
    };
    input.setEncoding("utf8");
    input.on("data", (chunk: string) => {
      if (got) return; // nothing is expected after the job line
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl >= 0) deliver(buf.slice(0, nl));
      else if (buf.length > MAX_JOB_BYTES) deliver(buf); // parseJob refuses it as too large
    });
    let eofJob = false;
    const gone = () => {
      if (!got) {
        eofJob = true; // no newline: EOF ends the job (an old half-closing client: nothing to watch)
        deliver(buf);
      } else if (!eofJob) ac.abort();
    };
    input.on("end", gone);
    input.on("close", gone);
    input.on("error", gone);
  });
}
