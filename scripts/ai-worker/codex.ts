import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { BetaMessage, BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { CodexConfig } from "./codex-config";
import { extractJsonObject, validateAgainstSchema } from "./json-check";
import type { CallTokens, ModelReply } from "./model";
import type { ModelRequest } from "./params";
import { schemaFor } from "./schemas";

/**
 * Codex provider · runs one prompt through the OpenAI Codex CLI (`codex exec`), logged in with the owner's ChatGPT/Codex
 * subscription, and returns the same ModelReply shape as the Claude API client, so process.ts does not change.
 *
 * Every run:
 * - non-interactive, no approvals, read-only sandbox, ephemeral (no session files), user config and rules ignored, and the
 *   agent's tools turned off (no shell, apps, browser, web search): the model answers from the prompt alone;
 * - the prompt goes on stdin; the schema and the final answer live in a private temp dir (mode 700) deleted afterwards;
 * - the child gets an allow-listed environment: never the Claude API key, the agent key or an OpenAI key (an OpenAI key
 *   would switch Codex to API billing);
 * - nothing the run prints is logged: failures are reduced to a kind (limit, auth, timeout, missing, invalid, error).
 * The answer must be ONE JSON object matching the kind's schema; an invalid one is asked again once with the validation
 * errors, then the run fails as "invalid" (the router sends the item to the Claude API).
 */

/** The child's environment (plain record: the allow-list below decides what is in it). */
export type ChildEnv = Record<string, string | undefined>;
export type CodexRunResult = { code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string };
export type CodexRunner = (bin: string, args: string[], input: string, opts: { cwd: string; env: ChildEnv; timeoutMs: number }) => Promise<CodexRunResult>;
export type CodexFailureKind = "limit" | "auth" | "timeout" | "missing" | "invalid" | "error";

export class CodexFailure extends Error {
  constructor(
    public readonly kind: CodexFailureKind,
    public readonly calls: CallTokens[],
    /** invalid only: the last answer as returned (never logged), echoed back on a Codex-only re-ask. */
    public readonly lastText?: string,
  ) {
    super(`codex ${kind}`);
  }
}

const STDOUT_CAP = 16 * 1024 * 1024;
const STDERR_CAP = 64 * 1024;

/** The real runner: spawn, prompt on stdin, kill the whole process group on timeout. */
export const spawnRunner: CodexRunner = (bin, args, input, { cwd, env, timeoutMs }) =>
  new Promise((resolve) => {
    let settled = false;
    const done = (r: CodexRunResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(bin, args, { cwd, env: env as NodeJS.ProcessEnv, stdio: ["pipe", "pipe", "pipe"], detached: true });
    } catch (e) {
      done({ code: null, stdout: "", stderr: "", timedOut: false, spawnError: (e as NodeJS.ErrnoException).code ?? "spawn_error" });
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (d: string) => {
      if (stdout.length < STDOUT_CAP) stdout += d;
    });
    child.stderr?.on("data", (d: string) => {
      stderr = (stderr + d).slice(-STDERR_CAP);
    });
    const killAll = (sig: NodeJS.Signals) => {
      try {
        if (child.pid) process.kill(-child.pid, sig);
      } catch {
        try {
          child.kill(sig);
        } catch {
          /* already gone */
        }
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      killAll("SIGTERM");
      setTimeout(() => killAll("SIGKILL"), 5_000).unref();
    }, timeoutMs);
    child.on("error", (e) => {
      clearTimeout(timer);
      done({ code: null, stdout, stderr, timedOut, spawnError: (e as NodeJS.ErrnoException).code ?? "spawn_error" });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ code, stdout, stderr, timedOut });
    });
    child.stdin?.on("error", () => undefined);
    child.stdin?.end(input);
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
export function codexArgs(cfg: CodexConfig, o: { dir: string; lastPath: string; schemaPath?: string; disable?: string[] }): string[] {
  const a = ["exec", "--json", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules", "--sandbox", "read-only", "--color", "never", "-C", o.dir];
  a.push("-c", 'approval_policy="never"', "-c", 'web_search="disabled"');
  for (const f of o.disable ?? cfg.disableFeatures) a.push("--disable", f);
  if (cfg.model) a.push("-m", cfg.model);
  if (cfg.reasoningEffort) a.push("-c", `model_reasoning_effort="${cfg.reasoningEffort}"`);
  if (o.schemaPath) a.push("--output-schema", o.schemaPath);
  a.push("-o", o.lastPath, "-");
  return a;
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

const LIMIT = /usage limit|rate[ _-]?limit|too many requests|\b429\b|quota|limit (?:reached|exceeded)|hit your .{0,40}limit|out of credits/i;
const AUTH = /\b401\b|\b403\b|unauthori[sz]ed|not logged in|log ?in again|sign ?in again|please (?:log|sign) ?in|login required|codex login|auth(?:entication)? (?:failed|expired|required|error)|(?:access|refresh|id)?[ _-]?token (?:has )?(?:expired|is invalid|was revoked|invalid|revoked)|session (?:has )?expired/i;
/** What went wrong, from the exit, the event errors and stderr (read here, never logged). */
export function classifyFailure(r: CodexRunResult, errors: string[]): CodexFailureKind {
  if (r.spawnError) return r.spawnError === "ENOENT" || r.spawnError === "EACCES" || r.spawnError === "ENOTDIR" ? "missing" : "error";
  if (r.code === 127 || r.code === 126) return "missing";
  if (r.timedOut) return "timeout";
  const text = `${errors.join("\n")}\n${r.stderr}`;
  if (LIMIT.test(text)) return "limit";
  if (AUTH.test(text)) return "auth";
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
  /** Throws CodexFailure when the run failed (limit, auth, timeout, missing, invalid after one retry, error). */
  run(req: ModelRequest): Promise<ModelReply>;
}

export type CodexDeps = { runner?: CodexRunner; tmpRoot?: string; env?: ChildEnv; disable?: string[] };

export function codexClient(cfg: CodexConfig, deps: CodexDeps = {}): CodexProvider {
  const runner = deps.runner ?? spawnRunner;
  const label = codexModelLabel(cfg.model);
  return {
    async run(req) {
      const schema = schemaFor(req.kind);
      // Private dir (mkdtemp is 0700): the schema and the final answer only; removed whatever happens.
      const dir = await mkdtemp(path.join(deps.tmpRoot ?? tmpdir(), "soji-codex-"));
      const calls: CallTokens[] = [];
      try {
        const schemaPath = cfg.outputSchema ? path.join(dir, "schema.json") : undefined;
        if (schemaPath) await writeFile(schemaPath, JSON.stringify(schema), { mode: 0o600 });
        let correction: { previous: string; errors: string[] } | undefined;
        for (let i = 0; i < 2; i++) {
          const lastPath = path.join(dir, `answer-${i}.txt`);
          const r = await runner(cfg.bin, codexArgs(cfg, { dir, lastPath, schemaPath, disable: deps.disable }), codexPrompt(req, schema, correction), { cwd: dir, env: childEnv(dir, deps.env), timeoutMs: cfg.timeoutMs });
          const ev = parseEvents(r.stdout);
          const fileText = await readFile(lastPath, "utf8").catch(() => "");
          const text = fileText.trim() ? fileText : ev.lastText ?? "";
          const call: CallTokens = { model: label, inputTokens: Math.max(0, ev.usage.input - ev.usage.cached), outputTokens: ev.usage.output, cacheReadTokens: ev.usage.cached, cacheWriteTokens: 0 };
          if (r.spawnError || r.timedOut || r.code !== 0 || !text.trim()) {
            const kind = r.spawnError || r.timedOut || r.code !== 0 ? classifyFailure(r, ev.errors) : ev.errors.length || ev.failed ? classifyFailure(r, ev.errors) : "invalid";
            // A binary that never started made no call; anything else reached (or may have reached) the service.
            if (kind !== "missing") calls.push({ ...call, outcome: kind === "invalid" ? "rejected" : "error" });
            throw new CodexFailure(kind, calls, kind === "invalid" ? text : undefined);
          }
          const json = extractJsonObject(text);
          const errors = json ? validateAgainstSchema(json, schema) : ["the answer has no JSON object"];
          if (!errors.length) {
            calls.push(call);
            return { message: codexMessage(label, JSON.stringify(json)), json, calls };
          }
          calls.push({ ...call, outcome: "rejected" });
          correction = { previous: text, errors };
        }
        throw new CodexFailure("invalid", calls, correction?.previous);
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    },
  };
}

/**
 * Start-up check (offline: no prompt, no login): the binary answers `--version`, and the feature names to turn off are the
 * ones this CLI version knows (an unknown name would make every run fail). Returns the list to use.
 */
export async function codexPreflight(cfg: CodexConfig, runner: CodexRunner = spawnRunner, env: ChildEnv = process.env): Promise<{ ok: boolean; version?: string; disable: string[]; dropped: string[] }> {
  const dir = await mkdtemp(path.join(tmpdir(), "soji-codex-pre-"));
  try {
    const v = await runner(cfg.bin, ["--version"], "", { cwd: dir, env: childEnv(dir, env), timeoutMs: 30_000 });
    if (v.spawnError || v.code !== 0) return { ok: false, disable: cfg.disableFeatures, dropped: [] };
    const version = v.stdout.trim().split("\n")[0]?.slice(0, 60);
    const f = await runner(cfg.bin, ["features", "list"], "", { cwd: dir, env: childEnv(dir, env), timeoutMs: 30_000 });
    if (f.spawnError || f.code !== 0) return { ok: true, version, disable: cfg.disableFeatures, dropped: [] };
    const known = new Set(f.stdout.split("\n").map((l) => l.trim().split(/\s+/)[0] ?? "").filter((n) => /^[a-z0-9_]+$/.test(n)));
    if (!known.size) return { ok: true, version, disable: cfg.disableFeatures, dropped: [] };
    return { ok: true, version, disable: cfg.disableFeatures.filter((n) => known.has(n)), dropped: cfg.disableFeatures.filter((n) => !known.has(n)) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
