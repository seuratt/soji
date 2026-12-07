import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import type { BetaMessage, BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { DEFAULT_CODEX_DISABLE, REQUIRED_CODEX_DISABLE, type CodexConfig } from "./codex-config";
import { extractJsonObject, validateAgainstSchema } from "./json-check";
import type { CallTokens, ModelReply } from "./model";
import { LeaseLostError, type ModelRequest } from "./params";
import { codexNormalize, schemaFor } from "./schemas";

/**
 * Codex provider · runs one prompt through the OpenAI Codex CLI (`codex exec`), logged in with the owner's ChatGPT/Codex
 * subscription, and returns the same ModelReply shape as the Claude API client, so process.ts barely changes.
 *
 * Isolation (Pedro, 2026-12-08): in production the CLI never runs as the worker. Each run is one JSON job sent over a unix
 * socket (CODEX_SOCKET) to the soji-codex runner (ops/world-vps/soji-codex.socket + soji-codex@.service), a separate Linux
 * user with its own CODEX_HOME (mode 700) and no access to the worker's env file, keys or files. The job carries only the
 * prompt, the schema, the model and the feature list: never an environment. Without CODEX_SOCKET (local development, the
 * tuning harness) the same job runs in-process through the direct executor.
 *
 * Every run:
 * - non-interactive, no approvals, read-only sandbox, ephemeral (no session files), user config and rules ignored, and every
 *   tool-like feature turned off (checked at start-up: the model must see no tool at all, or Codex is refused);
 * - the prompt goes on stdin; the schema and the final answer live in a private temp dir (mode 700) deleted afterwards;
 * - the child gets an allow-listed environment: never the Claude API key, the agent key or an OpenAI key (an OpenAI key
 *   would switch Codex to API billing);
 * - a hard deadline: the run always ends (timeout + 10 s at most), its process group is killed and its pipes closed;
 * - nothing the run prints is logged: failures are reduced to a kind (limit, auth, timeout, missing, model, invalid, error).
 * The answer must be ONE JSON object matching the kind's schema; an invalid one is asked again once with the validation
 * errors (the lease is extended first), then the run fails as "invalid".
 */

/** The child's environment (plain record: the allow-list below decides what is in it). */
export type ChildEnv = Record<string, string | undefined>;
export type CodexRunResult = { code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string };
export type RunOpts = {
  cwd: string;
  env: ChildEnv;
  timeoutMs: number;
  killGraceMs?: number;
  hardGraceMs?: number;
  exitGraceMs?: number;
  /** R2-m4 · aborted (the worker hung up): the process group is killed at once and the run settles. */
  signal?: AbortSignal;
};
export type CodexRunner = (bin: string, args: string[], input: string, opts: RunOpts) => Promise<CodexRunResult>;
export type CodexFailureKind = "limit" | "auth" | "timeout" | "missing" | "model" | "invalid" | "error";

export class CodexFailure extends Error {
  constructor(
    public readonly kind: CodexFailureKind,
    public readonly calls: CallTokens[],
    /** invalid only: the last answer as returned (never logged), echoed back on a Codex re-ask. */
    public readonly lastText?: string,
  ) {
    super(`codex ${kind}`);
  }
}

const STDOUT_CAP = 16 * 1024 * 1024;
const STDERR_CAP = 64 * 1024;

/**
 * The real runner: spawn in its own process group, prompt on stdin. At the timeout the group gets SIGTERM, then SIGKILL;
 * the promise ALWAYS settles: on "close", shortly after "exit" (a grandchild may keep the pipes open), or at the hard
 * deadline (timeout + 10 s), when the pipes are destroyed and the group is killed whatever state it is in.
 */
export const spawnRunner: CodexRunner = (bin, args, input, { cwd, env, timeoutMs, killGraceMs = 5_000, hardGraceMs = 10_000, exitGraceMs = 2_000, signal }) =>
  new Promise((resolve) => {
    let settled = false;
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let child: ReturnType<typeof spawn> | undefined;
    const timers: NodeJS.Timeout[] = [];
    const killAll = (sig: NodeJS.Signals) => {
      try {
        if (child?.pid) process.kill(-child.pid, sig);
      } catch {
        try {
          child?.kill(sig);
        } catch {
          /* already gone */
        }
      }
    };
    const done = (r: CodexRunResult) => {
      if (settled) return;
      settled = true;
      for (const t of timers) clearTimeout(t);
      signal?.removeEventListener("abort", onAbort);
      // Nothing of this run may outlive it: the pipes are closed and anything left in the group is killed.
      child?.stdout?.destroy();
      child?.stderr?.destroy();
      child?.stdin?.destroy();
      killAll("SIGKILL");
      resolve(r);
    };
    function onAbort() {
      done({ code: null, stdout, stderr, timedOut: false, spawnError: "aborted" });
    }
    if (signal?.aborted) return done({ code: null, stdout: "", stderr: "", timedOut: false, spawnError: "aborted" });
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      child = spawn(bin, args, { cwd, env: env as NodeJS.ProcessEnv, stdio: ["pipe", "pipe", "pipe"], detached: true });
    } catch (e) {
      done({ code: null, stdout: "", stderr: "", timedOut: false, spawnError: (e as NodeJS.ErrnoException).code ?? "spawn_error" });
      return;
    }
    const c = child;
    c.stdout?.setEncoding("utf8");
    c.stderr?.setEncoding("utf8");
    c.stdout?.on("data", (d: string) => {
      if (stdout.length < STDOUT_CAP) stdout += d;
    });
    c.stderr?.on("data", (d: string) => {
      stderr = (stderr + d).slice(-STDERR_CAP);
    });
    timers.push(
      setTimeout(() => {
        timedOut = true;
        killAll("SIGTERM");
        timers.push(setTimeout(() => killAll("SIGKILL"), killGraceMs));
      }, timeoutMs),
      setTimeout(() => {
        timedOut = true;
        done({ code: null, stdout, stderr, timedOut });
      }, timeoutMs + hardGraceMs),
    );
    c.on("error", (e) => done({ code: null, stdout, stderr, timedOut, spawnError: (e as NodeJS.ErrnoException).code ?? "spawn_error" }));
    c.on("exit", (code) => {
      timers.push(setTimeout(() => done({ code, stdout, stderr, timedOut }), exitGraceMs));
    });
    c.on("close", (code) => done({ code, stdout, stderr, timedOut }));
    c.stdin?.on("error", () => undefined);
    c.stdin?.end(input);
  });

/** The environment the CLI gets: what it needs to run and reach its own service, nothing else. */
const ENV_ALLOW = ["PATH", "HOME", "CODEX_HOME", "LANG", "LC_ALL", "TZ", "HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy", "SSL_CERT_FILE", "SSL_CERT_DIR", "NODE_EXTRA_CA_CERTS"];
export function childEnv(dir: string, env: ChildEnv = process.env): ChildEnv {
  const out: ChildEnv = {};
  for (const k of ENV_ALLOW) if (env[k] !== undefined) out[k] = env[k];
  out.TMPDIR = dir;
  out.NO_COLOR = "1";
  return out;
}

/** The arguments of one run. The prompt is read from stdin ("-"). */
export function codexArgs(o: { dir: string; lastPath: string; schemaPath?: string; disable: string[]; model: string; effort: string }): string[] {
  // --strict-config: an override the CLI does not know is an error, never silently ignored.
  const a = ["exec", "--json", "--ephemeral", "--strict-config", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules", "--sandbox", "read-only", "--color", "never", "-C", o.dir];
  a.push("-c", 'approval_policy="never"', "-c", 'web_search="disabled"');
  // F3 · the CLI's own SQLite state and log databases go to this run's private temp dir (deleted after the run), so nothing
  // of the person's data can stay in CODEX_HOME (keys checked offline against 0.172.0 with --strict-config).
  a.push("-c", `sqlite_home=${JSON.stringify(o.dir)}`, "-c", `log_dir=${JSON.stringify(o.dir)}`);
  for (const f of o.disable) a.push("--disable", f);
  if (o.model) a.push("-m", o.model);
  if (o.effort) a.push("-c", `model_reasoning_effort="${o.effort}"`);
  if (o.schemaPath) a.push("--output-schema", o.schemaPath);
  a.push("-o", o.lastPath, "-");
  return a;
}

/**
 * The tools the model would be given with these settings (offline: `codex debug prompt-input` makes no request). R2-m6 ·
 * the same settings as a run, as far as this subcommand takes them (it has no --sandbox flag, so the sandbox goes in as a
 * config key). F1 · it has no --ignore-user-config either: the executor runs it (and `features list`) with CODEX_HOME set
 * to the run's empty temp dir, so no user config.toml is read, exactly like the run's --ignore-user-config.
 */
export function toolsArgs(o: { disable: string[]; model: string; effort?: string }): string[] {
  const a = ["debug", "prompt-input", "-c", 'approval_policy="never"', "-c", 'web_search="disabled"', "-c", 'sandbox_mode="read-only"'];
  if (o.model) a.push("-c", `model="${o.model}"`);
  if (o.effort) a.push("-c", `model_reasoning_effort="${o.effort}"`);
  for (const f of o.disable) a.push("--disable", f);
  a.push("Reply with OK.");
  return a;
}

/**
 * One unit of Codex work, as sent over the socket to the soji-codex runner. Deliberately no environment, no paths and no
 * binary: the runner decides those itself. `exec` is a model run; the others are the offline start-up checks.
 */
export type CodexJob =
  | { op: "version" }
  | { op: "features" }
  | { op: "tools"; model: string; effort?: string; disable: string[] }
  | { op: "exec"; prompt: string; schema: Record<string, unknown> | null; model: string; effort: string; disable: string[]; timeoutMs: number };
/** What came back: the exit, the JSONL events (stdout), the stderr tail (read, never logged) and the final answer file. */
export type CodexJobResult = CodexRunResult & { answer: string };
export type CodexExecutor = (job: CodexJob, signal?: AbortSignal) => Promise<CodexJobResult>;

const CHECK_TIMEOUT_MS = 60_000;

/** Runs a job in this process (the soji-codex runner itself; locally, the dev worker and the tuning harness). */
export function directExecutor(d: { bin: string; runner?: CodexRunner; tmpRoot?: string; env?: ChildEnv; timeoutCapMs?: number }): CodexExecutor {
  const runner = d.runner ?? spawnRunner;
  return async (job, signal) => {
    // Private dir (mkdtemp is 0700): the schema and the final answer only; removed whatever happens.
    const dir = await mkdtemp(path.join(d.tmpRoot ?? tmpdir(), "soji-codex-"));
    try {
      const env = childEnv(dir, d.env);
      // F1 · the offline checks read no user config (as the run's --ignore-user-config): an empty CODEX_HOME of their own.
      const checkEnv: ChildEnv = { ...env, CODEX_HOME: dir, HOME: dir };
      if (job.op === "version") return { ...(await runner(d.bin, ["--version"], "", { cwd: dir, env: checkEnv, timeoutMs: CHECK_TIMEOUT_MS, signal })), answer: "" };
      if (job.op === "features") return { ...(await runner(d.bin, ["features", "list"], "", { cwd: dir, env: checkEnv, timeoutMs: CHECK_TIMEOUT_MS, signal })), answer: "" };
      if (job.op === "tools") return { ...(await runner(d.bin, toolsArgs(job), "", { cwd: dir, env: checkEnv, timeoutMs: CHECK_TIMEOUT_MS, signal })), answer: "" };
      const schemaPath = job.schema ? path.join(dir, "schema.json") : undefined;
      if (schemaPath) await writeFile(schemaPath, JSON.stringify(job.schema), { mode: 0o600 });
      const lastPath = path.join(dir, "answer.txt");
      const timeoutMs = Math.min(job.timeoutMs, d.timeoutCapMs ?? Number.MAX_SAFE_INTEGER);
      const r = await runner(d.bin, codexArgs({ dir, lastPath, schemaPath, disable: job.disable, model: job.model, effort: job.effort }), job.prompt, { cwd: dir, env, timeoutMs, signal });
      return { ...r, answer: await readFile(lastPath, "utf8").catch(() => "") };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  };
}

const REPLY_CAP = 24 * 1024 * 1024;
/**
 * Sends a job to the soji-codex runner over its unix socket: one connection per job, the job as ONE JSON line. The worker
 * keeps its side open while the run lasts, so a worker that goes away (crash, restart, its own deadline) is a hang-up the
 * runner sees and answers by killing the run (R2-m4). The runner answers with one JSON result and closes. A socket that is not there reads as "missing" (Codex refused). The
 * client has its own deadline (the job's timeout + 30 s), so a stuck runner never holds the worker.
 */
export function socketExecutor(socketPath: string, o: { graceMs?: number } = {}): CodexExecutor {
  return (job) =>
    new Promise((resolve) => {
      let settled = false;
      let buf = "";
      const fail = (spawnError: string, timedOut = false) => finish({ code: null, stdout: "", stderr: "", timedOut, spawnError, answer: "" });
      const finish = (r: CodexJobResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        sock.destroy();
        resolve(r);
      };
      const sock = net.createConnection(socketPath);
      const timer = setTimeout(() => finish({ code: null, stdout: "", stderr: "", timedOut: true, answer: "" }), (job.op === "exec" ? job.timeoutMs : CHECK_TIMEOUT_MS) + (o.graceMs ?? 30_000));
      sock.setEncoding("utf8");
      sock.on("connect", () => sock.write(`${JSON.stringify(job)}\n`));
      sock.on("data", (d: string) => {
        buf += d;
        if (buf.length > REPLY_CAP) fail("reply_too_large");
      });
      sock.on("error", (e: NodeJS.ErrnoException) => fail(e.code === "ENOENT" || e.code === "ECONNREFUSED" || e.code === "EACCES" ? "ENOENT" : e.code ?? "socket_error"));
      sock.on("end", () => {
        try {
          const r = JSON.parse(buf) as Partial<CodexJobResult>;
          const str = (v: unknown) => (typeof v === "string" ? v : "");
          finish({ code: typeof r.code === "number" ? r.code : null, stdout: str(r.stdout), stderr: str(r.stderr), timedOut: r.timedOut === true, spawnError: typeof r.spawnError === "string" ? r.spawnError : undefined, answer: str(r.answer) });
        } catch {
          fail("bad_reply");
        }
      });
    });
}

/** "codex-<model>" in the form the server's usage records accept ([a-z0-9.-], at most 40). Cost: 0 € (subscription). */
export const codexModelLabel = (model: string) => `codex-${(model || "default").toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 34) || "default"}`;

type Usage = { input: number; cached: number; output: number };
/** The JSONL events of `codex exec --json`: the last agent message, the token usage, and any error texts. */
export function parseEvents(stdout: string): { lastText: string | null; usage: Usage; errors: string[]; failed: boolean } {
  let lastText: string | null = null;
  const usage: Usage = { input: 0, cached: 0, output: 0 };
  const errors: string[] = [];
  let failed = false;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);
  for (const line of stdout.split("\n")) {
    const l = line.trim();
    if (!l.startsWith("{")) continue;
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(l);
    } catch {
      continue;
    }
    const type = String(ev.type ?? "");
    if (type === "item.completed") {
      const it = (ev.item ?? {}) as Record<string, unknown>;
      const details = (it.details ?? {}) as Record<string, unknown>;
      const itType = it.type ?? it.item_type ?? details.type;
      const text = it.text ?? details.text;
      if (itType === "agent_message" && typeof text === "string") lastText = text;
      if (itType === "error" && typeof (it.message ?? details.message) === "string") errors.push(String(it.message ?? details.message));
    } else if (type === "turn.completed") {
      const u = (ev.usage ?? {}) as Record<string, unknown>;
      usage.input += n(u.input_tokens);
      usage.cached += n(u.cached_input_tokens);
      usage.output += n(u.output_tokens);
    } else if (type === "turn.failed") {
      failed = true;
      const e = (ev.error ?? {}) as Record<string, unknown>;
      if (typeof e.message === "string") errors.push(e.message);
    } else if (type === "error") {
      if (typeof ev.message === "string") errors.push(ev.message);
    }
  }
  return { lastText, usage, errors, failed };
}

/**
 * A usage/rate limit. Worker QA 1 · no bare "429" (token counts, telemetry) or bare "quota": the status must read as one,
 * and the router confirms a limit with the no-PII probe before it pauses Codex or sends anything to the Claude API.
 */
const LIMIT = /usage limit|rate[ _-]?limit(?:ed|[ _](?:reached|exceeded))?\b|too many requests|(?:status|http|error)[: ]{1,3}429\b|\b429 too many|insufficient_quota|quota (?:exceeded|reached)|exceeded your .{0,30}quota|limit (?:reached|exceeded)|hit your .{0,40}limit|out of credits/i;
const AUTH = /\b401\b|unauthori[sz]ed|not logged in|log ?in again|sign ?in again|please (?:log|sign) ?in|login required|codex login|auth(?:entication)? (?:failed|expired|required|error)|(?:access|refresh|id)?[ _-]?token (?:has )?(?:expired|is invalid|was revoked|invalid|revoked)|session (?:has )?expired/i;
/**
 * The account cannot use the model (yet): GPT-6.1 Sol answers HTTP 400 on accounts the rollout has not reached. R2-M1 ·
 * explicit phrases only (a bare "400 … model" also matches per-item errors such as a context-window overflow), and an
 * item run that matches is still checked with the no-PII probe before anything is paused (router.ts).
 */
const MODEL = /\bmodel\b.{0,60}\b(?:not found|not supported|does not exist|is not available|no access|do(?:es)? not have access|not enabled)|(?:unsupported|unknown|invalid) model\b/i;
/** What went wrong, from the exit, the event errors and stderr (read here, never logged). */
export function classifyFailure(r: CodexRunResult, errors: string[]): CodexFailureKind {
  if (r.spawnError) return r.spawnError === "ENOENT" || r.spawnError === "EACCES" || r.spawnError === "ENOTDIR" ? "missing" : "error";
  if (r.code === 127 || r.code === 126) return "missing";
  if (r.timedOut) return "timeout";
  const text = `${errors.join("\n")}\n${r.stderr}`;
  if (LIMIT.test(text)) return "limit";
  if (AUTH.test(text)) return "auth";
  if (MODEL.test(text)) return "model";
  return "error";
}

const blockText = (m: BetaMessageParam): string => {
  const c = m.content as unknown;
  if (typeof c === "string") return c;
  return Array.isArray(c) ? c.map((b: { type?: string; text?: string }) => (b.type === "text" ? b.text ?? "" : "")).join("") : "";
};

/**
 * The single prompt Codex reads: the frozen system prompt, the output contract (one JSON object, the schema), and the
 * conversation so far (the person's data as DATA, any earlier answer and the server's rejection notes).
 */
export function codexPrompt(req: ModelRequest, schema: Record<string, unknown>, correction?: { previous: string; errors: string[] }): string {
  const parts = [
    "<instructions>",
    req.system,
    "",
    "OUTPUT CONTRACT: reply with ONE JSON object and nothing else: no prose before or after, no Markdown, no code fences.",
    "Every property of the schema must be present and no other property may appear. Use an empty string or an empty list when there is nothing to put.",
    "You have no tools for this task: do not run commands, read or write files, or browse. Work only from the material in this prompt.",
    // Codex tuning (07/12) · the server's fact check reads every "<word> <skill noun>" phrase as a skill claim.
    "SKILL WORDING: in the message, the letter and every change (after and why), name a skill, tool or method only with words the CV or the job ad uses. Put no new describing word in front of a skill noun (write 'queries' or 'SQL queries' when the CV says 'queries' and 'SQL', never 'database queries'; never 'concrete development' or 'practical analysis'). When the ad is in another language than the one you write in, refer to its requirements in general terms ('the work described in the ad') instead of translating its skill phrases into new ones. In CV text keep the CV's own verb or noun form (a CV that says 'Revisão de traduções' keeps 'Revisão de traduções').",
    "gaps: at most 8, the most important first.",
    `JSON Schema of the answer: ${JSON.stringify(schema)}`,
    "</instructions>",
  ];
  for (const m of req.messages) {
    const text = blockText(m);
    if (m.role === "user") parts.push("", "<user_turn>", text, "</user_turn>");
    else parts.push("", "<your_previous_answer>", text.slice(0, 60_000), "</your_previous_answer>");
  }
  if (correction) {
    parts.push(
      "",
      "<your_previous_answer>",
      correction.previous.slice(0, 60_000),
      "</your_previous_answer>",
      "",
      "<user_turn>",
      `Your previous answer could not be used: it is not one JSON object matching the schema. Problems:\n${correction.errors.map((e) => `- ${e}`).join("\n")}\nReply again with ONLY the corrected JSON object, keeping the content and fixing exactly these problems.`,
      "</user_turn>",
    );
  }
  return parts.join("\n");
}

/** A ModelReply-compatible message for a Codex answer (process.ts reads stop_reason and content; echoOf replays it). */
export function codexMessage(model: string, text: string): BetaMessage {
  return {
    id: "codex",
    type: "message",
    role: "assistant",
    model,
    stop_reason: "end_turn",
    stop_sequence: null,
    stop_details: null,
    content: [{ type: "text", text, citations: null }],
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  } as unknown as BetaMessage;
}

export interface CodexProvider {
  /** Throws CodexFailure when the run failed (limit, auth, timeout, missing, model, invalid after one retry, error), or
   * LeaseLostError when the lease could not be extended before the retry. */
  run(req: ModelRequest): Promise<ModelReply>;
}

export type CodexDeps = { executor?: CodexExecutor; runner?: CodexRunner; tmpRoot?: string; env?: ChildEnv; disable?: string[] };

/** The executor for this configuration: the soji-codex socket when CODEX_SOCKET is set, else in-process. */
export const executorFor = (cfg: CodexConfig, deps: CodexDeps = {}): CodexExecutor =>
  deps.executor ?? (cfg.socket ? socketExecutor(cfg.socket) : directExecutor({ bin: cfg.bin, runner: deps.runner, tmpRoot: deps.tmpRoot, env: deps.env }));

export function codexClient(cfg: CodexConfig, deps: CodexDeps = {}): CodexProvider {
  const exec = executorFor(cfg, deps);
  const label = codexModelLabel(cfg.model);
  return {
    async run(req) {
      const schema = schemaFor(req.kind);
      const calls: CallTokens[] = [];
      let correction: { previous: string; errors: string[] } | undefined;
      for (let i = 0; i < 2; i++) {
        // M3 · the retry is a whole new run (up to CODEX_TIMEOUT_MS): the lease is extended first, or nothing is spent.
        if (i > 0 && req.heartbeat && !(await req.heartbeat())) throw new LeaseLostError(calls);
        const r = await exec({ op: "exec", prompt: codexPrompt(req, schema, correction), schema: cfg.outputSchema ? schema : null, model: cfg.model, effort: cfg.reasoningEffort, disable: deps.disable ?? cfg.disableFeatures, timeoutMs: cfg.timeoutMs });
        const ev = parseEvents(r.stdout);
        const text = r.answer.trim() ? r.answer : ev.lastText ?? "";
        const call: CallTokens = { model: label, inputTokens: Math.max(0, ev.usage.input - ev.usage.cached), outputTokens: ev.usage.output, cacheReadTokens: ev.usage.cached, cacheWriteTokens: 0 };
        const ranOk = !r.spawnError && !r.timedOut && r.code === 0;
        if (ranOk && !text.trim() && !ev.errors.length && !ev.failed) {
          // Worker QA 8 · an empty answer from a clean run gets Codex's own retry, like an invalid one.
          calls.push({ ...call, outcome: "rejected" });
          correction = { previous: "", errors: ["the answer was empty: reply with the JSON object"] };
          continue;
        }
        if (!ranOk || !text.trim()) {
          const kind = classifyFailure(r, ev.errors);
          // A binary that never started made no call; anything else reached (or may have reached) the service.
          if (kind !== "missing") calls.push({ ...call, outcome: kind === "invalid" ? "rejected" : "error" });
          throw new CodexFailure(kind, calls, kind === "invalid" ? text : undefined);
        }
        const json = extractJsonObject(text);
        const errors = json ? validateAgainstSchema(json, schema) : ["the answer has no JSON object"];
        if (!errors.length) {
          calls.push(call);
          const fixed = codexNormalize(req.kind, json!);
          return { message: codexMessage(label, JSON.stringify(fixed)), json: fixed, calls };
        }
        calls.push({ ...call, outcome: "rejected" });
        correction = { previous: text, errors };
      }
      throw new CodexFailure("invalid", calls, correction?.previous);
    },
  };
}

/** Tool names in `codex debug prompt-input` output: every named entry of a "tools" list (namespaces are only folders). */
export function toolNames(json: unknown): string[] {
  const names = new Set<string>();
  const walk = (o: unknown, inTools: boolean) => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, inTools));
    if (!o || typeof o !== "object") return;
    const r = o as Record<string, unknown>;
    if (inTools && typeof r.name === "string" && r.type !== "namespace") names.add(String(r.name).slice(0, 60));
    for (const [k, v] of Object.entries(r)) walk(v, inTools || k === "tools");
  };
  walk(json, false);
  return [...names].sort();
}

/** Enabled features that give the agent a capability (tools, browsing, apps, agents, code, hooks): all turned off. */
const TOOL_LIKE = /tool|exec|browser|image_generation|view_image|search|plugin|^apps$|agent|mcp|automation|computer|shell|repl|code_mode|web|goal|skill|sleep|hook|memor|collab|request_permissions|patch/;
/** Safety or budget switches that only look tool-like: left as the CLI sets them. */
const KEEP_ON = new Set(["untrusted_as_tool_output"]);

/** Parses `codex features list` ("name  stage  true|false" per line). */
export function parseFeatures(stdout: string): { known: Set<string>; enabled: Set<string> } {
  const known = new Set<string>();
  const enabled = new Set<string>();
  for (const line of stdout.split("\n")) {
    const parts = line.trim().split(/\s+/);
    const name = parts[0] ?? "";
    if (!/^[a-z0-9_]{1,60}$/.test(name)) continue;
    known.add(name);
    if (parts.at(-1) === "true") enabled.add(name);
  }
  return { known, enabled };
}

/**
 * R2-M2 · the feature list a run must pass, built from the CLI's own `features list`: whatever was asked, PLUS the default
 * list, PLUS every tool-like feature the CLI reports as enabled, limited to the names the CLI knows. Throws when the CLI
 * does not know shell_tool/unified_exec (command execution could not be turned off). Used by the preflight (worker side)
 * and again by the soji-codex runner on every exec/tools job, so a worker that sends a short or empty list changes nothing.
 */
export function safeDisable(requested: readonly string[], featuresStdout: string): string[] {
  const { known } = parseFeatures(featuresStdout);
  const absent = REQUIRED_CODEX_DISABLE.filter((n) => !known.has(n));
  if (absent.length) throw new UnsafeCodexError(`this CLI does not know ${absent.join(",")}: command execution could not be turned off`);
  // F2 · from the request only names that may be turned off: the default list or tool-like names, never a KEEP_ON switch.
  const allowed = (n: string) => !KEEP_ON.has(n) && (DEFAULT_CODEX_DISABLE.includes(n) || TOOL_LIKE.test(n));
  // F1 · every tool-like feature the CLI knows is turned off, whatever its current state (a default can change later).
  const wanted = new Set([...requested.filter(allowed), ...DEFAULT_CODEX_DISABLE.filter((n) => !KEEP_ON.has(n)), ...[...known].filter((n) => TOOL_LIKE.test(n) && !KEEP_ON.has(n))]);
  return [...wanted].filter((n) => known.has(n)).sort();
}
export class UnsafeCodexError extends Error {}

export type PreflightKind = "missing" | "unsafe" | "model" | "auth" | "limit" | "error";
export type PreflightResult = { ok: boolean; kind?: PreflightKind; version?: string; disable: string[]; detail?: string };

const PROBE_SCHEMA = { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"], additionalProperties: false };

/**
 * Start-up check (M1, fails closed). Codex is refused (treated as missing) unless:
 * - the binary answers `--version` and `features list`;
 * - the CLI knows shell_tool and unified_exec (the switches that remove command execution);
 * - with every tool-like feature it reports as enabled turned off (plus the default list), `codex debug prompt-input`
 *   shows the model NO tool at all.
 * Then, unless CODEX_PROBE=off, one tiny real run ({"ok": true}) reports a model the account cannot use yet (HTTP 400),
 * an expired login or a usage limit before any item is claimed. The probe carries no personal data.
 * Returns the feature list every run must pass.
 */
export async function codexPreflight(cfg: CodexConfig, deps: CodexDeps & { probe?: boolean } = {}): Promise<PreflightResult> {
  const exec = executorFor(cfg, deps);
  const refuse = (kind: PreflightKind, detail?: string, version?: string): PreflightResult => ({ ok: false, kind, detail, version, disable: [] });
  const v = await exec({ op: "version" });
  if (v.spawnError || v.code !== 0) return refuse("missing", v.spawnError ? `start: ${v.spawnError.slice(0, 40)}` : `--version exit ${v.code}`);
  const version = v.stdout.trim().split("\n")[0]?.slice(0, 60);
  const f = await exec({ op: "features" });
  if (f.spawnError || f.code !== 0) return refuse("missing", "features list failed", version);
  let disable: string[];
  try {
    disable = safeDisable(deps.disable ?? cfg.disableFeatures, f.stdout);
  } catch (e) {
    return refuse("unsafe", (e as Error).message, version);
  }
  const t = await exec({ op: "tools", model: cfg.model, effort: cfg.reasoningEffort, disable });
  if (t.spawnError || t.code !== 0) return refuse("unsafe", "the tool check did not run", version);
  let tools: string[];
  try {
    tools = toolNames(JSON.parse(t.stdout));
  } catch {
    return refuse("unsafe", "the tool check gave no readable answer", version);
  }
  if (tools.length) return refuse("unsafe", `the model would still see tools: ${tools.slice(0, 12).join(",")}`, version);
  if (deps.probe ?? cfg.probe) {
    const kind = await codexProbe(cfg, { ...deps, disable });
    if (kind) {
      const k: PreflightKind = kind === "missing" || kind === "model" || kind === "auth" || kind === "limit" ? kind : "error";
      return refuse(k, `probe run failed (${kind})`, version);
    }
  }
  return { ok: true, version, disable };
}

/**
 * The no-PII probe: one tiny real run ({"ok": true}). Returns null when it worked, else the failure kind. R2-M1 · also run
 * after an item failed as "model"/"auth": only a failing probe pauses Codex for everyone, a working one means the failure
 * belonged to that item (context window, content policy...).
 */
export async function codexProbe(cfg: CodexConfig, deps: CodexDeps = {}): Promise<CodexFailureKind | null> {
  const exec = executorFor(cfg, deps);
  const r = await exec({ op: "exec", prompt: 'Reply with the JSON object {"ok": true} and nothing else.', schema: cfg.outputSchema ? PROBE_SCHEMA : null, model: cfg.model, effort: "", disable: deps.disable ?? cfg.disableFeatures, timeoutMs: Math.min(cfg.timeoutMs, 120_000) });
  const ev = parseEvents(r.stdout);
  if (r.spawnError || r.timedOut || r.code !== 0 || ev.failed) return classifyFailure(r, ev.errors);
  return null;
}
