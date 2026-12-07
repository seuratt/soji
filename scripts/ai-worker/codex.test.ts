import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessage } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { chmod, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SojiApi } from "./api";
import { classifyFailure, codexArgs, codexClient, codexModelLabel, codexPreflight, codexProbe, directExecutor, safeDisable, parseEvents, parseFeatures, socketExecutor, spawnRunner, toolNames, toolsArgs, type CodexExecutor, type CodexJob, type CodexRunner } from "./codex";
import { DEFAULT_CODEX_DISABLE } from "./codex-config";
import { handleJob, JOB_READ_TIMEOUT_MS, parseJob, readJobLine } from "./codex-wrapper";
import { ConfigError, describeConfig, loadCodexConfig, loadConfig, type CodexConfig } from "./config";
import { extractJsonObject, MAX_ANSWER_CHARS, validateAgainstSchema } from "./json-check";
import { jsonOf, usageOf, type ModelClient } from "./model";
import { processItem } from "./process";
import { routedClient } from "./router";
import { JOB_PREP_SCHEMA } from "./schemas";
import type { AiProvider, CallUsage, FailMode, JobPrepItem, Verification } from "./types";
import { runOnce } from "./worker";

/**
 * Codex provider · the worker with a FAKE Codex runner (and one fake `codex` binary on disk), a fake Claude API client and a
 * fake SOJI server. No login, no network, no OpenAI or Anthropic call, no cost.
 */
const SECRET_CV = "Zyxwv Analytics"; // appears only in the person's CV: must never reach a log line
const cv = {
  headline: "QA analyst", summary: "Five years testing spreadsheets.",
  experience: [{ company: SECRET_CV, title: "QA Analyst", start: "2020", end: "Present", location: "Lisbon", bullets: ["Tested 40 workbooks a month", "Wrote test plans"] }],
  education: [{ institution: "Uni Lisboa", degree: "BSc Maths", year: "2019" }],
  skills: ["Excel", "SQL"], languages: [{ language: "Portuguese", level: "Native" }], certifications: [],
};
const BOTH: AiProvider[] = ["codex", "anthropic"];
/** providers null = an old server that sends none. */
const prep = (id = "prep1", providers: AiProvider[] | null = BOTH): JobPrepItem => ({
  id, mode: "full", docLanguage: "en", messageLanguage: "pt", note: null,
  job: { title: "Spreadsheet QA", company: "Mercor", text: "Review AI workbooks." },
  cv, instructions: { rules: ["Never invent."], output: "{}" }, claimToken: "tok",
  ...(providers ? { providers } : {}),
});
const answer = { headline: "QA analyst for spreadsheets", summary: "Five years testing spreadsheets.", skills: ["Excel", "SQL"], bullets: [["Tested 40 workbooks a month", "Wrote test plans"]], message: "Olá", notes: [], gaps: [], changes: [{ field: "headline", role: 0, bullet: 0, before: "QA analyst", after: "QA analyst for spreadsheets", why: "A vaga pede QA." }], injectionSuspected: false };

const CFG: CodexConfig = { ...loadCodexConfig({}), model: "gpt-5.5-codex", timeoutMs: 60_000 };
const LABEL = "codex-gpt-5.5-codex";

type Step = { text?: string; usage?: { input_tokens: number; cached_input_tokens: number; output_tokens: number }; code?: number; stderr?: string; errorEvent?: string; timedOut?: boolean; spawnError?: string };
/** What `codex features list` prints on the fake CLI (the soji-codex runner reads it before every exec/tools job). */
const CLI_FEATURES = ["shell_tool  stable  true", "unified_exec  stable  true", "apps  stable  true", "untrusted_as_tool_output  stable  true", "fast_mode  stable  true"].join("\n");

function fakeRunner(steps: Step[]) {
  const seen: { args: string[]; input: string; env: Record<string, string | undefined>; cwd: string }[] = [];
  const runner: CodexRunner = async (_bin, args, input, opts) => {
    if (args[0] === "features") return { code: 0, stdout: CLI_FEATURES, stderr: "", timedOut: false };
    // F1 · the runner's per-run tool check (`debug prompt-input`): the model sees no tool.
    if (args[0] === "debug") return { code: 0, stdout: JSON.stringify([{ type: "message", tools: [] }]), stderr: "", timedOut: false };
    seen.push({ args, input, env: opts.env, cwd: opts.cwd });
    const s = steps.shift();
    if (!s) throw new Error("no more fake codex steps");
    const out = args[args.indexOf("-o") + 1]!;
    if (s.text !== undefined) await writeFile(out, s.text);
    const lines = [JSON.stringify({ type: "thread.started", thread_id: "t" })];
    if (s.text !== undefined) lines.push(JSON.stringify({ type: "item.completed", item: { id: "i", type: "agent_message", text: s.text } }));
    if (s.errorEvent) lines.push(JSON.stringify({ type: "turn.failed", error: { message: s.errorEvent } }));
    else lines.push(JSON.stringify({ type: "turn.completed", usage: s.usage ?? { input_tokens: 1200, cached_input_tokens: 200, output_tokens: 900 } }));
    // stderr echoes the prompt (the CV) on purpose: it must never be logged.
    return { code: s.code ?? (s.errorEvent ? 1 : 0), stdout: lines.join("\n"), stderr: `${s.stderr ?? ""}\n${input}`, timedOut: !!s.timedOut, spawnError: s.spawnError };
  };
  return { runner, seen };
}

const reply = (json: unknown, model = "claude-opus-5-5") =>
  ({ id: "m", type: "message", role: "assistant", model, stop_reason: "end_turn", stop_sequence: null, stop_details: null, content: [{ type: "text", text: JSON.stringify(json), citations: null }], usage: { input_tokens: 100, output_tokens: 2000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }) as unknown as BetaMessage;
function fakeClaude() {
  let runs = 0;
  let verifies = 0;
  const client: ModelClient = {
    async run() {
      runs++;
      const m = reply(answer);
      return { message: m, json: jsonOf(m), calls: usageOf(m) };
    },
    async verify() {
      verifies++;
      const m = reply({ unsupported: [] }, "claude-haiku-5-5");
      return { message: m, json: jsonOf(m), calls: usageOf(m) };
    },
  };
  return { client, runs: () => runs, verifies: () => verifies };
}

function fakeApi(o: { claims?: JobPrepItem[]; extend?: (n: number) => number } = {}) {
  const usage: CallUsage[][] = [];
  const fails: { id: string; reason: string; mode: FailMode }[] = [];
  const submits: { result: unknown; verification?: Verification }[] = [];
  const offers: unknown[] = [];
  let claims = 0;
  let attempts = 0;
  let extends_ = 0;
  const api: SojiApi = {
    claimJobPreps: async (_l, offer) => (claims++, offers.push(offer), o.claims ?? []),
    claimCvAi: async () => [],
    recordUsage: async (_q, _id, _k, u) => (usage.push([...u]), { status: 200 }),
    extend: async () => ({ status: o.extend ? o.extend(++extends_) : (++extends_, 200) }),
    precheck: async () => ({ status: 200, ok: true, verifierInput: { kind: "JOB_PREP", source: "s", output: "o" } }),
    submit: async (_q, _id, result, verification) => (submits.push({ result, verification }), { status: 200, ok: true }),
    fail: async (_q, id, reason, mode) => {
      fails.push({ id, reason, mode });
      if (mode.free) return { status: 200, retry: false, free: true };
      attempts++;
      return { status: 200, retry: !!mode.again && attempts < 3 };
    },
  };
  return { api, usage, fails, submits, offers, claims: () => claims, extends: () => extends_ };
}

const noSleep = async () => undefined;
let tmpRoot = "";
let logs: string[] = [];
const log = (l: string) => logs.push(l);
beforeEach(async () => {
  tmpRoot = await mkdtemp(path.join(tmpdir(), "codex-test-"));
  logs = [];
});
afterEach(async () => {
  // Privacy: no log line ever carries the person's CV.
  for (const l of logs) expect(l).not.toContain(SECRET_CV);
  await rm(tmpRoot, { recursive: true, force: true });
});

const run = (model: ModelClient, a: ReturnType<typeof fakeApi>, item = prep(), verifier = false) => processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item }, { api: a.api, model, sleep: noSleep, log, verifier });
const loop = (model: ModelClient, a: ReturnType<typeof fakeApi>) => runOnce({ api: a.api, model, batch: 2, pollBusyMs: 1, pollIdleMs: 1, log, sleep: noSleep, verifier: false });
const FREE = { retry: true, free: true };

describe("Codex provider: runs (Codex first, Claude API only for a usage limit)", () => {
  it("success: read-only, ephemeral, no tools, prompt on stdin, allow-listed env; usage recorded as codex-<model>; temp dir removed", async () => {
    const { runner, seen } = fakeRunner([{ text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot, env: { PATH: "/usr/bin", HOME: "/h", CODEX_HOME: "/c", ANTHROPIC_API_KEY: "sk-ant-x", APP_AGENT_API_KEY: "agent", OPENAI_API_KEY: "sk-openai" } }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const a = fakeApi();
    expect(await run(model, a, prep(), true)).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(0);
    const { args, input, env } = seen[0]!;
    expect(args.slice(0, 2)).toEqual(["exec", "--json"]);
    for (const x of ["--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules", 'approval_policy="never"', 'web_search="disabled"', "--output-schema"]) expect(args).toContain(x);
    expect(args[args.indexOf("--sandbox") + 1]).toBe("read-only");
    expect(args.filter((_, i) => args[i - 1] === "--disable")).toEqual(expect.arrayContaining(["shell_tool", "unified_exec", "apps", "browser_use", "view_image", "js_repl", "code_mode", "standalone_web_search", "search_tool", "incremental_tools"]));
    expect(args[args.indexOf("-m") + 1]).toBe("gpt-5.5-codex");
    expect(args.at(-1)).toBe("-");
    expect(args.join(" ")).not.toContain(SECRET_CV); // the CV goes on stdin only
    expect(input).toContain(SECRET_CV);
    expect(input).toContain("ONE JSON object");
    expect(env).toMatchObject({ PATH: "/usr/bin", HOME: "/h", CODEX_HOME: "/c" });
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.APP_AGENT_API_KEY).toBeUndefined();
    expect(env.OPENAI_API_KEY).toBeUndefined();
    expect(a.usage).toEqual([
      [{ model: LABEL, attempt: 1, call: 0, outcome: "ok", inputTokens: 1000, outputTokens: 900, cacheReadTokens: 200, cacheWriteTokens: 0 }],
      [{ model: "claude-haiku-5-5", attempt: 0, call: 1, outcome: "ok", inputTokens: 100, outputTokens: 2000, cacheReadTokens: 0, cacheWriteTokens: 0 }],
    ]);
    // The item allows the Claude API, so the verifier (Haiku) runs.
    expect(claude.verifies()).toBe(1);
    expect(a.submits[0]!.verification).toMatchObject({ status: "ok" });
    expect(await readdir(tmpRoot)).toEqual([]);
  });

  it("invalid JSON, then one retry with the validation errors (lease extended first), then a valid answer", async () => {
    const { runner, seen } = fakeRunner([{ text: "Sure! Here is the CV you asked for." }, { text: "```json\n" + JSON.stringify(answer) + "\n```" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "done", attempts: 1 });
    expect(seen).toHaveLength(2);
    expect(seen[1]!.input).toContain("could not be used");
    expect(seen[1]!.input).toContain("the answer has no JSON object");
    expect(claude.runs()).toBe(0);
    expect(a.extends()).toBe(2); // before the call, and again before Codex's own retry (M3)
    expect(a.usage[0]!.map((u) => [u.model, u.outcome])).toEqual([[LABEL, "rejected"], [LABEL, "ok"]]);
  });

  it("a schema violation is named in the retry (path, not text)", async () => {
    const bad = { ...answer, extra: "x" } as Record<string, unknown>;
    delete bad.gaps;
    const { runner, seen } = fakeRunner([{ text: JSON.stringify(bad) }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 1_800_000, log });
    await run(model, fakeApi());
    expect(seen[1]!.input).toContain('$: missing property "gaps"');
    expect(seen[1]!.input).toContain('$: unexpected property "extra"');
  });

  it("Codex tuning (07/12) · more than 8 gaps: the first 8 reach the server, the rest of the answer as Codex wrote it", async () => {
    const gaps = Array.from({ length: 12 }, (_, i) => ({ requirement: `R${i}`, why: "w", question: "q" }));
    const { runner, seen } = fakeRunner([{ text: JSON.stringify({ ...answer, gaps }) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 1_800_000, log });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "done", attempts: 1 });
    expect(seen).toHaveLength(1);
    const sent = a.submits[0]!.result as Record<string, unknown>;
    expect(sent.gaps).toEqual(gaps.slice(0, 8));
    expect(sent.message).toBe(answer.message);
    expect(seen[0]!.input).toContain("gaps: at most 8, the most important first.");
    expect(seen[0]!.input).toContain("SKILL WORDING:");
  });

  it("invalid twice → a counted no_json attempt, asked again on Codex (never the Claude API)", async () => {
    const { runner, seen } = fakeRunner([{ text: "no" }, { text: "{\"headline\": 1}" }, { text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "done", attempts: 2 });
    expect(claude.runs()).toBe(0);
    expect(seen).toHaveLength(3);
    expect(a.fails).toEqual([{ id: "prep1", reason: "no_json", mode: { retry: false, again: true } }]);
    expect(a.usage.flat().map((u) => [u.model, u.outcome, u.call])).toEqual([[LABEL, "rejected", 0], [LABEL, "rejected", 1], [LABEL, "ok", 2]]);
  });

  it("usage limit → the lease is extended, then the Claude API; Codex paused; claims offer the Claude API only; Codex back after", async () => {
    let t = 1_000_000;
    const { runner, seen } = fakeRunner([{ errorEvent: "You've hit your usage limit. Try again in 3 hours." }, { text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 30 * 60_000, log, now: () => t });
    const a = fakeApi();
    expect(await run(model, a, prep("p1"))).toEqual({ state: "done", attempts: 1 });
    // Worker QA 3 · the paid (Claude) calls and the Codex calls go in separate reports, the paid ones first.
    expect(a.usage.map((b) => b.map((u) => [u.model, u.outcome]))).toEqual([[["claude-opus-5-5", "ok"]], [[LABEL, "error"]]]);
    expect(a.extends()).toBe(2); // before the Codex call and before the Claude fallback (M3)
    expect(model.cooldownUntil()).toBe(t + 30 * 60_000);
    expect(logs.some((l) => /codex limit: Codex paused for 30 min, items with the new consent go to the Claude API/.test(l))).toBe(true);
    // During the cool-down the claim offers the Claude API only (the server then sends items with providers ["anthropic"]).
    t += 10 * 60_000;
    expect(await model.claimOffer()).toEqual({ providers: ["anthropic"], holdCodex: false });
    await run(model, fakeApi(), prep("p2", ["anthropic"]));
    expect(seen).toHaveLength(1);
    expect(claude.runs()).toBe(2);
    t += 21 * 60_000;
    expect(await model.claimOffer()).toEqual({ providers: ["codex", "anthropic"], holdCodex: false });
    await run(model, fakeApi(), prep("p3"));
    expect(seen).toHaveLength(2);
    expect(claude.runs()).toBe(2);
    expect(logs.some((l) => /cool-down over \(limit\)/.test(l))).toBe(true);
  });

  it("usage limit on an item that does not allow the Claude API (€ cap reached) → back to the queue, free", async () => {
    const { runner } = fakeRunner([{ errorEvent: "429 Too Many Requests" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a, prep("c", ["codex"]))).toEqual({ state: "requeued", reason: "codex_limit", attempts: 1 });
    expect(a.fails).toEqual([{ id: "c", reason: "codex_limit", mode: FREE }]);
    expect(claude.runs()).toBe(0);
  });

  it("lease lost before the Claude fallback → stop, nothing spent on the Claude API", async () => {
    const { runner } = fakeRunner([{ errorEvent: "usage limit reached" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi({ extend: (n) => (n === 1 ? 200 : 409) });
    expect(await run(model, a)).toEqual({ state: "gone", attempts: 1 });
    expect(claude.runs()).toBe(0);
    expect(a.fails).toEqual([]);
    expect(a.usage.flat().map((u) => u.model)).toEqual([LABEL]); // the Codex run is still recorded
  });

  it("lease lost before Codex's own retry → stop, no second run", async () => {
    const { runner, seen } = fakeRunner([{ text: "no json" }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log });
    const a = fakeApi({ extend: (n) => (n === 1 ? 200 : 409) });
    expect(await run(model, a)).toEqual({ state: "gone", attempts: 1 });
    expect(seen).toHaveLength(1);
  });

  it("expired login → Codex paused, the item back to the queue (free), NOT to the Claude API; claims hold Codex items", async () => {
    let t = 0;
    const { runner } = fakeRunner([{ code: 1, stderr: "Error: Your access token could not be refreshed. Please log in again." }]);
    const claude = fakeClaude();
    let checks = 0;
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log, now: () => t, recheck: async () => (checks++ === 0 ? { ok: false, kind: "auth", disable: [] } : { ok: true, disable: [] }) });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "codex_auth", attempts: 1 });
    expect(a.fails).toEqual([{ id: "prep1", reason: "codex_auth", mode: FREE }]);
    expect(claude.runs()).toBe(0);
    expect(logs.some((l) => l.includes("codex auth") && l.includes("log in again as soji-codex"))).toBe(true);
    expect(await model.claimOffer()).toEqual({ providers: ["anthropic"], holdCodex: true });
    // Legacy-consent items (Anthropic only) still run on the Claude API meanwhile.
    expect(await run(model, fakeApi(), prep("old", ["anthropic"]))).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(1);
    // Cool-down over: the start-up check runs again; failing keeps Codex paused, passing brings it back.
    t += 61_000;
    expect(await model.claimOffer()).toEqual({ providers: ["anthropic"], holdCodex: true });
    t += 61_000;
    expect(await model.claimOffer()).toEqual({ providers: ["codex", "anthropic"], holdCodex: false });
    expect(checks).toBe(2);
  });

  it("timeout and generic errors → back to the queue for Codex (free), no cool-down, never the Claude API", async () => {
    for (const step of [{ timedOut: true, code: null as unknown as number }, { code: 1, stderr: "panic: something" }] as Step[]) {
      const { runner } = fakeRunner([step]);
      const claude = fakeClaude();
      const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
      const a = fakeApi();
      const out = await run(model, a);
      expect(out.state).toBe("requeued");
      expect(a.fails[0]!.mode).toEqual(FREE);
      expect(claude.runs()).toBe(0);
      expect(model.cooldownUntil()).toBe(0);
    }
  });

  it("an unusable model (HTTP 400) → Codex paused with the CODEX_MODEL hint, item back free", async () => {
    const { runner } = fakeRunner([{ code: 1, errorEvent: "unexpected status 400 Bad Request: The model `gpt-6.1-sol` does not exist or you do not have access to it." }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "codex_model", attempts: 1 });
    expect(model.pausedFor()).toBe("model");
    expect(logs.some((l) => l.includes("CODEX_MODEL"))).toBe(true);
  });

  it("consent: Anthropic-only items (old consent, or no providers from an old server) go to the Claude API only", async () => {
    for (const item of [prep("legacy", ["anthropic"]), prep("old-server", null)]) {
      const { runner, seen } = fakeRunner([]);
      const claude = fakeClaude();
      const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
      expect(await run(model, fakeApi(), item, true)).toEqual({ state: "done", attempts: 1 });
      expect(seen).toHaveLength(0);
      expect(claude.runs()).toBe(1);
    }
  });

  it("consent: an Anthropic-only item on a Codex-only worker is never sent to Codex (back to the queue, free)", async () => {
    const { runner, seen } = fakeRunner([]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a, prep("legacy", ["anthropic"]))).toEqual({ state: "requeued", reason: "no_provider", attempts: 1 });
    expect(seen).toHaveLength(0);
  });

  it("€ cap: an item without the Claude API (providers [codex]) runs on Codex with the verifier skipped", async () => {
    const { runner } = fakeRunner([{ text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a, prep("c", ["codex"]), true)).toEqual({ state: "done", attempts: 1 });
    expect(claude.verifies()).toBe(0);
    expect(a.submits[0]!.verification).toEqual({ status: "skipped" });
  });

  it("an item that fell back after a limit stays on the Claude API for its re-ask (no mixing)", async () => {
    const { runner, seen } = fakeRunner([{ errorEvent: "rate limit" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 1, log });
    const a = fakeApi();
    let n = 0;
    a.api.submit = async () => (n++ === 0 ? { status: 422, ok: false, retry: true, issues: ["new_number"] } : { status: 200, ok: true });
    expect(await run(model, a)).toEqual({ state: "done", attempts: 2 });
    expect(seen).toHaveLength(1);
    expect(claude.runs()).toBe(2);
  });

  it("our own crash gives the item back free in Codex mode only; the default worker counts it as in production (worker QA 4)", async () => {
    const plain: ModelClient = { run: async () => ({ message: null as unknown as BetaMessage, json: null, calls: [] }) };
    const a = fakeApi();
    await expect(run(plain, a)).rejects.toThrow();
    expect(a.fails).toEqual([{ id: "prep1", reason: "worker_error", mode: { retry: true } }]);
    const routed = routedClient({ codex: codexClient(CFG, { runner: fakeRunner([]).runner, tmpRoot }), cooldownMs: 60_000, log });
    routed.run = plain.run;
    const b = fakeApi();
    await expect(run(routed, b, prep("prep1", ["codex"]))).rejects.toThrow();
    expect(b.fails).toEqual([{ id: "prep1", reason: "worker_error", mode: FREE }]);
  });

  it("worker QA 4 · a crash after a paid Claude call in the same claim is NOT free", async () => {
    const claude = fakeClaude();
    const routed = routedClient({ codex: codexClient(CFG, { runner: fakeRunner([]).runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    a.api.submit = async () => {
      throw new Error("SOJI unreachable");
    };
    await expect(run(routed, a, prep("legacy", ["anthropic"]))).rejects.toThrow("SOJI unreachable");
    expect(claude.runs()).toBe(1);
    expect(a.fails).toEqual([{ id: "legacy", reason: "worker_error", mode: { retry: true } }]);
  });
});

describe("Codex provider: Codex only (no ANTHROPIC_API_KEY) and the loop", () => {
  it("config: starts with AI_PROVIDER=codex and no key; verifier skipped; timeout capped at 10 min; never prints keys", () => {
    const c = loadConfig({ AI_PROVIDER: "codex", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "agent-secret", CODEX_MODEL: "gpt-6.1-sol", CODEX_COOLDOWN_MS: "600000" });
    expect(c.provider).toBe("codex");
    expect(c.anthropicApiKey).toBe("");
    expect(c.verifier).toBe(false);
    expect(c.codex).toMatchObject({ bin: "codex", model: "gpt-6.1-sol", cooldownMs: 600_000, timeoutMs: 420_000, outputSchema: true, socket: "", probe: true });
    expect(describeConfig(c)).toContain("fallback=none");
    expect(describeConfig(c)).not.toContain("agent-secret");
    expect(loadCodexConfig({ CODEX_TIMEOUT_MS: "1800000" }).timeoutMs).toBe(420_000);
    expect(loadCodexConfig({ CODEX_TIMEOUT_MS: "600000" }).timeoutMs).toBe(600_000);
    const both = loadConfig({ AI_PROVIDER: "codex", ANTHROPIC_API_KEY: "sk-ant-k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a", CODEX_SOCKET: "/run/soji-codex/codex.sock" });
    expect(both.verifier).toBe(true);
    expect(describeConfig(both)).toContain("fallback=claude-api");
    expect(describeConfig(both)).toContain("socket");
    expect(describeConfig(both)).not.toContain("sk-ant-k");
  });

  it("config: in production Codex mode needs CODEX_SOCKET (the soji-codex runner)", () => {
    const env = { AI_PROVIDER: "codex", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a", NODE_ENV: "production" };
    expect(() => loadConfig(env)).toThrow(/CODEX_SOCKET/);
    expect(loadConfig({ ...env, CODEX_SOCKET: "/run/soji-codex/codex.sock" }).codex.socket).toBe("/run/soji-codex/codex.sock");
  });

  it("config: unset or anthropic keeps today's behaviour; anything else is refused", () => {
    expect(() => loadConfig({ SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ AI_PROVIDER: "anthropic", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ AI_PROVIDER: "openai", ANTHROPIC_API_KEY: "k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(ConfigError);
    const c = loadConfig({ ANTHROPIC_API_KEY: "k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" });
    expect(c.provider).toBe("anthropic");
    expect(describeConfig(c)).not.toContain("codex");
  });

  it("the claim carries the offer; limit → back free, Codex paused, and the loop claims nothing during the cool-down", async () => {
    let t = 0;
    const { runner } = fakeRunner([{ errorEvent: "Rate limit reached for requests (429)" }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log, now: () => t });
    expect(model.verify).toBeUndefined();
    const a = fakeApi({ claims: [prep()] });
    expect(await loop(model, a)).toEqual([{ state: "requeued", reason: "codex_limit", attempts: 1 }]);
    expect(a.offers[0]).toEqual({ providers: ["codex"], holdCodex: false });
    expect(a.fails).toEqual([{ id: "prep1", reason: "codex_limit", mode: FREE }]);
    expect(a.usage).toEqual([[expect.objectContaining({ model: LABEL, outcome: "error" })]]);
    expect(logs.some((l) => l.includes("no fallback (Codex only)"))).toBe(true);
    expect(await loop(model, a)).toEqual([]);
    expect(a.claims()).toBe(1); // nothing offered while paused, so nothing claimed
    t += 61_000;
    expect(await loop(model, a)).toEqual([{ state: "done", attempts: 1 }]);
  });

  it("m4: a batch stops at the first pause; the rest goes back unstarted (free)", async () => {
    const { runner, seen } = fakeRunner([{ code: 1, stderr: "401 Unauthorized" }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi({ claims: [prep("one"), prep("two")] });
    expect(await loop(model, a)).toEqual([{ state: "requeued", reason: "codex_auth", attempts: 1 }, { state: "requeued", reason: "provider_paused", attempts: 0 }]);
    expect(seen).toHaveLength(1);
    expect(a.fails).toEqual([{ id: "one", reason: "codex_auth", mode: FREE }, { id: "two", reason: "provider_paused", mode: FREE }]);
  });

  it("m4: a failed start-up check starts the worker paused (Codex items held; nothing offered without a key)", async () => {
    const { runner } = fakeRunner([]);
    const solo = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    solo.pause("unsafe", "the model would still see tools: exec");
    expect(await solo.claimOffer()).toEqual({ providers: [], holdCodex: true });
    expect(await loop(solo, fakeApi({ claims: [prep()] }))).toEqual([]);
    const withKey = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log });
    withKey.pause("missing");
    expect(await withKey.claimOffer()).toEqual({ providers: ["anthropic"], holdCodex: true });
    expect(logs.some((l) => l.includes("Codex refused"))).toBe(true);
  });

  it("success is submitted with verification skipped", async () => {
    const { runner } = fakeRunner([{ text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi();
    await run(model, a);
    expect(a.submits[0]!.verification).toEqual({ status: "skipped" });
  });
});

describe("Codex provider: start-up check (M1, fails closed)", () => {
  const FEATURES = ["shell_tool  stable  true", "unified_exec  stable  true", "apps  stable  true", "view_image  stable  true", "collaboration_modes  stable  true", "untrusted_as_tool_output  stable  true", "fast_mode  stable  true", "js_repl  removed  false"].join("\n");
  const fakeExec = (o: { features?: string; tools?: unknown; probe?: { code: number; errorEvent?: string }; version?: number } = {}) => {
    const jobs: CodexJob[] = [];
    const exec: CodexExecutor = async (job) => {
      jobs.push(job);
      const base = { code: 0, stdout: "", stderr: "", timedOut: false, answer: "" };
      if (job.op === "version") return { ...base, code: o.version ?? 0, stdout: "codex-cli 0.172.0\n" };
      if (job.op === "features") return { ...base, stdout: o.features ?? FEATURES };
      if (job.op === "tools") return { ...base, stdout: JSON.stringify(o.tools ?? [{ type: "message", role: "user" }]) };
      const p = o.probe ?? { code: 0 };
      return { ...base, code: p.code, stdout: p.errorEvent ? JSON.stringify({ type: "turn.failed", error: { message: p.errorEvent } }) : "", answer: '{"ok":true}' };
    };
    return { exec, jobs };
  };

  it("passes: every enabled tool-like feature is turned off (safety switches kept), the model sees no tool, the probe answers", async () => {
    const { exec, jobs } = fakeExec();
    const pre = await codexPreflight(CFG, { executor: exec });
    expect(pre).toMatchObject({ ok: true, version: "codex-cli 0.172.0" });
    expect(pre.disable).toEqual(expect.arrayContaining(["shell_tool", "unified_exec", "apps", "view_image", "collaboration_modes", "js_repl"]));
    expect(pre.disable).not.toContain("untrusted_as_tool_output");
    expect(pre.disable).not.toContain("fast_mode");
    expect(pre.disable).not.toContain("browser_use"); // unknown to this CLI: never passed (it would make every run fail)
    const tools = jobs.find((j) => j.op === "tools") as Extract<CodexJob, { op: "tools" }>;
    expect(tools.disable).toEqual(pre.disable);
    const probe = jobs.find((j) => j.op === "exec") as Extract<CodexJob, { op: "exec" }>;
    expect(probe.prompt).not.toContain(SECRET_CV);
    expect(probe.disable).toEqual(pre.disable);
  });

  it("refused when the CLI does not know shell_tool or unified_exec", async () => {
    const { exec } = fakeExec({ features: "shell_tool  stable  true\napps  stable  true" });
    expect(await codexPreflight(CFG, { executor: exec, probe: false })).toMatchObject({ ok: false, kind: "unsafe", detail: expect.stringContaining("unified_exec") });
  });

  it("refused when the model would still see a tool, or the tool check gives no answer", async () => {
    const visible = fakeExec({ tools: [{ type: "additional_tools", tools: [{ type: "namespace", name: "functions", tools: [{ type: "custom", name: "exec" }] }] }] });
    expect(await codexPreflight(CFG, { executor: visible.exec, probe: false })).toMatchObject({ ok: false, kind: "unsafe", detail: expect.stringContaining("exec") });
    const broken: CodexExecutor = async (job) => (job.op === "tools" ? { code: 0, stdout: "not json", stderr: "", timedOut: false, answer: "" } : fakeExec().exec(job));
    expect(await codexPreflight(CFG, { executor: broken, probe: false })).toMatchObject({ ok: false, kind: "unsafe" });
  });

  it("the probe reports a model the account cannot use yet (HTTP 400), an expired login, a limit", async () => {
    const m = fakeExec({ probe: { code: 1, errorEvent: "status 400 Bad Request: model not supported for this account" } });
    expect(await codexPreflight({ ...CFG, model: "gpt-6.1-sol" }, { executor: m.exec })).toMatchObject({ ok: false, kind: "model" });
    expect(await codexPreflight(CFG, { executor: fakeExec({ probe: { code: 1, errorEvent: "401 Unauthorized" } }).exec })).toMatchObject({ ok: false, kind: "auth" });
    expect(await codexPreflight(CFG, { executor: fakeExec({ probe: { code: 1, errorEvent: "usage limit reached" } }).exec })).toMatchObject({ ok: false, kind: "limit" });
    expect(await codexPreflight(CFG, { executor: fakeExec({ version: 127 }).exec })).toMatchObject({ ok: false, kind: "missing" });
  });
});

describe("Codex provider: isolation (the soji-codex runner over a unix socket)", () => {
  it("the job sent over the socket and the command the runner spawns carry no worker environment", async () => {
    const SENTINELS = { APP_AGENT_API_KEY: "agent-SENTINEL-1", ANTHROPIC_API_KEY: "sk-ant-SENTINEL-2", OPENAI_API_KEY: "sk-SENTINEL-3", SOJI_BASE_URL: "https://SENTINEL-4" };
    const saved = { ...process.env };
    Object.assign(process.env, SENTINELS);
    const raws: string[] = [];
    const { runner, seen } = fakeRunner([{ text: JSON.stringify(answer) }]);
    // The runner side: its own environment only (what soji-codex@.service sets), never the worker's.
    const runnerEnv = { PATH: "/usr/bin", CODEX_HOME: "/var/lib/soji-codex/home", HOME: "/var/lib/soji-codex/home", LANG: "C.UTF-8" };
    const sock = path.join(tmpRoot, "c.sock");
    const server = net.createServer({ allowHalfOpen: true }, async (c) => {
      // The real runner's reading code: the job is the first line, the worker keeps the connection open.
      const { raw, hangup } = await readJobLine(c);
      raws.push(raw);
      const r = await handleJob(raw, directExecutor({ bin: "codex", runner, tmpRoot, env: runnerEnv }), hangup);
      c.end(JSON.stringify(r));
    });
    await new Promise<void>((r) => server.listen(sock, r));
    try {
      const client = codexClient({ ...CFG, socket: sock });
      const r = await client.run({ kind: "JOB_PREP", system: "S", messages: [{ role: "user", content: [{ type: "text", text: JSON.stringify({ cv }) }] }] });
      expect(r.json).toEqual(answer);
      const job = JSON.parse(raws[0]!) as Record<string, unknown>;
      expect(Object.keys(job).sort()).toEqual(["disable", "effort", "model", "op", "prompt", "schema", "timeoutMs"]);
      for (const v of Object.values(SENTINELS)) {
        expect(raws[0]).not.toContain(v);
        expect(JSON.stringify(seen[0]!.env)).not.toContain(v);
        expect(seen[0]!.args.join(" ")).not.toContain(v);
      }
      expect(Object.keys(seen[0]!.env).sort()).toEqual(["CODEX_HOME", "HOME", "LANG", "NO_COLOR", "PATH", "TMPDIR"]);
    } finally {
      process.env = saved;
      await new Promise((r) => server.close(r));
    }
  });

  it("no runner listening → Codex refused at start-up as missing", async () => {
    const pre = await codexPreflight({ ...CFG, socket: path.join(tmpRoot, "absent.sock") });
    expect(pre).toMatchObject({ ok: false, kind: "missing" });
  });

  it("a stuck runner never holds the worker: the client deadline answers as a timeout", async () => {
    const sock = path.join(tmpRoot, "stuck.sock");
    const server = net.createServer(() => undefined);
    await new Promise<void>((r) => server.listen(sock, r));
    try {
      const r = await socketExecutor(sock, { graceMs: 0 })({ op: "exec", prompt: "x", schema: null, model: "", effort: "", disable: [], timeoutMs: 200 });
      expect(r.timedOut).toBe(true);
      expect(classifyFailure(r, [])).toBe("timeout");
    } finally {
      server.close();
    }
  });

  it("the runner validates every job: unknown op, bad model, bad feature names, oversized fields are refused; timeout capped at 10 min", async () => {
    expect(() => parseJob("nope")).toThrow();
    expect(() => parseJob(JSON.stringify({ op: "shell", cmd: "id" }))).toThrow(/unknown op/);
    const REQ = ["shell_tool", "unified_exec"];
    expect(() => parseJob(JSON.stringify({ op: "tools", model: "x; rm -rf /", disable: REQ }))).toThrow(/model/);
    // R2-m5 · a model never starts with "-" (it could read as a flag) and is at most 60 chars.
    expect(() => parseJob(JSON.stringify({ op: "tools", model: "-c", disable: REQ }))).toThrow(/model/);
    expect(() => parseJob(JSON.stringify({ op: "tools", model: ".hidden", disable: REQ }))).toThrow(/model/);
    expect(() => parseJob(JSON.stringify({ op: "tools", model: `a${"b".repeat(60)}`, disable: REQ }))).toThrow(/model/);
    expect(parseJob(JSON.stringify({ op: "tools", model: `a${"b".repeat(59)}`, disable: REQ }))).toMatchObject({ op: "tools" });
    expect(() => parseJob(JSON.stringify({ op: "tools", model: "", disable: [...REQ, "--yolo"] }))).toThrow(/feature/);
    // R2-M2 · a list without shell_tool/unified_exec (or empty) is refused outright.
    expect(() => parseJob(JSON.stringify({ op: "tools", model: "", disable: [] }))).toThrow(/shell_tool/);
    expect(() => parseJob(JSON.stringify({ op: "exec", prompt: "p", schema: null, model: "", effort: "", disable: ["shell_tool"], timeoutMs: 1 }))).toThrow(/unified_exec/);
    expect(() => parseJob(JSON.stringify({ op: "exec", prompt: "", schema: null, model: "", effort: "", disable: REQ, timeoutMs: 1 }))).toThrow(/prompt/);
    expect(() => parseJob(JSON.stringify({ op: "exec", prompt: "p", schema: null, model: "", effort: "insane", disable: REQ, timeoutMs: 1 }))).toThrow(/effort/);
    const j = parseJob(JSON.stringify({ op: "exec", prompt: "p", schema: { type: "object" }, model: "gpt-6.1-sol", effort: "high", disable: REQ, timeoutMs: 9_999_999, env: { X: "1" }, bin: "/bin/sh" }));
    expect(j).toEqual({ op: "exec", prompt: "p", schema: { type: "object" }, model: "gpt-6.1-sol", effort: "high", disable: REQ, timeoutMs: 600_000 });
    const refused = await handleJob(JSON.stringify({ op: "shell" }), async () => {
      throw new Error("must not run");
    });
    expect(refused.spawnError).toMatch(/^refused/);
    expect(classifyFailure(refused, [])).toBe("error");
  });
});

describe("Codex provider: the real spawn path with a fake binary", () => {
  const writeBin = async (dir: string, body: string) => {
    const p = path.join(dir, "fake-codex.mjs");
    await writeFile(p, `#!/usr/bin/env node\n${body}`);
    await chmod(p, 0o755);
    return p;
  };

  it("a fake `codex`: start-up check (version, features, tools), then a run that reads stdin and writes the -o file; forbidden env never reaches it", async () => {
    const bin = await writeBin(
      tmpRoot,
      `
const args = process.argv.slice(2);
if (args[0] === "--version") { console.log("codex-cli 9.9.9"); process.exit(0); }
if (args[0] === "features") { console.log("shell_tool  stable  true\\nunified_exec  stable  true\\napps  stable  true\\nfast_mode  stable  true"); process.exit(0); }
if (args[0] === "debug") { const off = args.filter((_, i) => args[i - 1] === "--disable"); console.log(JSON.stringify([{ type: "additional_tools", tools: off.includes("shell_tool") ? [] : [{ type: "function", name: "shell" }] }])); process.exit(0); }
if (process.env.ANTHROPIC_API_KEY || process.env.APP_AGENT_API_KEY || process.env.OPENAI_API_KEY) process.exit(9);
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", async () => {
  const fs = await import("node:fs");
  if (!input.includes(${JSON.stringify(SECRET_CV)})) process.exit(8);
  fs.writeFileSync(args[args.indexOf("-o") + 1], ${JSON.stringify(JSON.stringify(answer))});
  console.log(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 10, cached_input_tokens: 0, output_tokens: 5 } }));
});`,
    );
    const cfg = { ...CFG, bin };
    const pre = await codexPreflight(cfg, { env: { PATH: process.env.PATH }, probe: false });
    expect(pre).toMatchObject({ ok: true, version: "codex-cli 9.9.9", disable: ["apps", "shell_tool", "unified_exec"] });
    const work = await mkdtemp(path.join(tmpRoot, "w-"));
    const client = codexClient(cfg, { tmpRoot: work, env: { PATH: process.env.PATH, ANTHROPIC_API_KEY: "sk-ant-x", APP_AGENT_API_KEY: "agent", OPENAI_API_KEY: "sk-o" }, disable: pre.disable });
    const r = await client.run({ kind: "JOB_PREP", system: "S", messages: [{ role: "user", content: [{ type: "text", text: JSON.stringify({ cv }) }] }] });
    expect(r.json).toEqual(answer);
    expect(r.calls).toEqual([{ model: LABEL, inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 }]);
    expect(await readdir(work)).toEqual([]);
  });

  it("timeout: the run is killed and reported as a timeout", async () => {
    const bin = await writeBin(tmpRoot, `setTimeout(() => process.exit(0), 30000);`);
    const r = await spawnRunner(bin, [], "", { cwd: tmpRoot, env: { PATH: process.env.PATH }, timeoutMs: 300 });
    expect(r.timedOut).toBe(true);
    expect(classifyFailure(r, [])).toBe("timeout");
  });

  it("M2 hard deadline: a run that ignores SIGTERM still settles at timeout + grace", async () => {
    const bin = await writeBin(tmpRoot, `process.on("SIGTERM", () => undefined); setInterval(() => undefined, 1000);`);
    const t0 = Date.now();
    const r = await spawnRunner(bin, [], "", { cwd: tmpRoot, env: { PATH: process.env.PATH }, timeoutMs: 300, killGraceMs: 60_000, hardGraceMs: 400 });
    expect(r.timedOut).toBe(true);
    expect(Date.now() - t0).toBeLessThan(5_000);
  });

  it("M2: settles on exit even when a detached grandchild keeps the pipes open", async () => {
    const bin = await writeBin(tmpRoot, `
const { spawn } = await import("node:child_process");
spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: ["ignore", "inherit", "inherit"], detached: true }).unref();
console.log("done");
process.exit(0);`);
    const t0 = Date.now();
    const r = await spawnRunner(bin, [], "", { cwd: tmpRoot, env: { PATH: process.env.PATH }, timeoutMs: 15_000, exitGraceMs: 200 });
    expect(r.code).toBe(0);
    expect(r.timedOut).toBe(false);
    expect(Date.now() - t0).toBeLessThan(5_000);
  });

  it("missing binary: start-up check refuses it; a run is reported as missing with no call recorded; item back free", async () => {
    const missing = { ...CFG, bin: path.join(tmpRoot, "nope", "codex") };
    const r = await spawnRunner(missing.bin, ["--version"], "", { cwd: tmpRoot, env: {}, timeoutMs: 1000 });
    expect(classifyFailure(r, [])).toBe("missing");
    expect(await codexPreflight(missing, { probe: false })).toMatchObject({ ok: false, kind: "missing" });
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(missing, { tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "codex_missing", attempts: 1 });
    expect(a.usage).toEqual([]);
    expect(claude.runs()).toBe(0);
    expect(model.cooldownUntil()).toBeGreaterThan(0);
  });
});

describe("Codex provider: helpers", () => {
  it("JSON extraction: whole text, fenced, embedded in prose; nothing when absent; bounded input", () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObject('Here:\n```json\n{"a":"}"}\n```')).toEqual({ a: "}" });
    expect(extractJsonObject('Answer: {"a":{"b":"x\\"}"}} trailing')).toEqual({ a: { b: 'x"}' } });
    expect(extractJsonObject("[1,2]")).toBeNull();
    expect(extractJsonObject("no json")).toBeNull();
    expect(extractJsonObject(" ".repeat(MAX_ANSWER_CHARS) + '{"a":1}')).toBeNull();
    // Only the first 64 "{" positions are tried: a hostile answer cannot make the search quadratic.
    expect(extractJsonObject("{x ".repeat(100) + '{"a":1}')).toBeNull();
    expect(extractJsonObject("{x ".repeat(10) + '{"a":1}')).toEqual({ a: 1 });
  });

  it("schema validation names paths and types, never values; inherited names are not properties", () => {
    expect(validateAgainstSchema(answer, JOB_PREP_SCHEMA)).toEqual([]);
    const errs = validateAgainstSchema({ ...answer, bullets: [[1]], changes: [{ ...answer.changes[0], field: "title" }], injectionSuspected: "no" }, JOB_PREP_SCHEMA);
    expect(errs).toEqual(['$.bullets[0][0]: must be a string', '$.changes[0].field: must be one of "headline", "summary", "skills", "bullet"', "$.injectionSuspected: must be true or false"]);
    const s = { type: "object", properties: { constructor: { type: "string" } }, required: ["constructor"], additionalProperties: false };
    expect(validateAgainstSchema({}, s)).toEqual(['$: missing property "constructor"']);
    expect(validateAgainstSchema({ toString: "x", constructor: "y" }, s)).toEqual(['$: unexpected property "toString"']);
  });

  it("failure classes: limit, auth, model, missing, error", () => {
    const r = (o: Partial<Parameters<typeof classifyFailure>[0]>) => ({ code: 1, stdout: "", stderr: "", timedOut: false, ...o });
    expect(classifyFailure(r({}), ["You've hit your usage limit. Upgrade to Pro or try again later."])).toBe("limit");
    expect(classifyFailure(r({ stderr: "stream error: 429 Too Many Requests" }), [])).toBe("limit");
    expect(classifyFailure(r({ stderr: "Not logged in. Run codex login" }), [])).toBe("auth");
    expect(classifyFailure(r({}), ["refresh token was revoked"])).toBe("auth");
    expect(classifyFailure(r({}), ["unexpected status 400 Bad Request: {\"detail\":\"The 'gpt-6.1-sol' model is not supported when using Codex with a ChatGPT account.\"}"])).toBe("model");
    expect(classifyFailure(r({ code: 127 }), [])).toBe("missing");
    expect(classifyFailure(r({ spawnError: "ENOENT" }), [])).toBe("missing");
    expect(classifyFailure(r({ stderr: "panic" }), [])).toBe("error");
  });

  it("events: last agent message, summed usage, error texts", () => {
    const out = [
      { type: "item.completed", item: { type: "agent_message", text: "first" } },
      { type: "turn.completed", usage: { input_tokens: 10, cached_input_tokens: 4, output_tokens: 3 } },
      { type: "item.completed", item: { details: { type: "agent_message", text: "second" } } },
      { type: "error", message: "boom" },
    ].map((e) => JSON.stringify(e)).join("\n");
    expect(parseEvents(`noise\n${out}\n`)).toEqual({ lastText: "second", usage: { input: 10, cached: 4, output: 3 }, errors: ["boom"], failed: false });
  });

  it("features list and tool names are parsed as the CLI prints them", () => {
    const f = parseFeatures("shell_tool                stable             true\nagent_message_board       under development  false\n\nBad Line\n");
    expect([...f.known]).toEqual(["shell_tool", "agent_message_board"]);
    expect([...f.enabled]).toEqual(["shell_tool"]);
    expect(toolNames([{ type: "additional_tools", tools: [{ type: "namespace", name: "functions", tools: [{ type: "function", name: "spawn_agent" }, { type: "custom", name: "exec" }] }] }])).toEqual(["exec", "spawn_agent"]);
    expect(toolNames([{ type: "additional_tools", tools: [] }, { type: "message", content: [{ name: "not a tool" }] }])).toEqual([]);
    // R2-m6 · the tool check uses the run's settings: read-only sandbox, model and effort.
    expect(toolsArgs({ model: "gpt-6.1-sol", effort: "high", disable: ["shell_tool"] })).toEqual(["debug", "prompt-input", "-c", 'approval_policy="never"', "-c", 'web_search="disabled"', "-c", 'sandbox_mode="read-only"', "-c", 'model="gpt-6.1-sol"', "-c", 'model_reasoning_effort="high"', "--disable", "shell_tool", "Reply with OK."]);
  });

  it("labels and args: model label fits the server's usage format; no model flag when unset; schema off", () => {
    expect(codexModelLabel("")).toBe("codex-default");
    expect(codexModelLabel("GPT-5.5 Codex")).toBe("codex-gpt-5.5-codex");
    expect(codexModelLabel("gpt-6.1-sol")).toBe("codex-gpt-6.1-sol");
    expect(codexModelLabel("x".repeat(80))).toMatch(/^[a-z0-9.-]{3,40}$/);
    const args = codexArgs({ dir: "/d", lastPath: "/d/a.txt", disable: ["shell_tool"], model: "", effort: "high" });
    expect(args).not.toContain("-m");
    expect(args).not.toContain("--output-schema");
    expect(args).toContain('model_reasoning_effort="high"');
  });
});

describe("Codex provider: QA round 2 fixes", () => {
  it("R2-M1: an item that reads as auth/model while the probe works → ONE normal attempt (not free), Codex stays on", async () => {
    for (const step of [
      { code: 1, errorEvent: "unexpected status 400 Bad Request: The model `gpt-6.1-sol` does not exist or you do not have access to it." },
      { code: 1, stderr: "Error: Your access token could not be refreshed. Please log in again." },
    ] as Step[]) {
      const { runner } = fakeRunner([step]);
      let probes = 0;
      const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log, probe: async () => (probes++, null) });
      const a = fakeApi();
      const out = await run(model, a);
      expect(out.state).toBe("requeued");
      expect(a.fails[0]!.reason).toMatch(/^codex_item_(model|auth)$/);
      expect(a.fails[0]!.mode).toEqual({ retry: true });
      expect(probes).toBe(1);
      expect(model.pausedFor()).toBeNull();
      expect(await model.claimOffer()).toEqual({ providers: ["codex", "anthropic"], holdCodex: false });
    }
  });

  it("R2-M1: the probe fails too → Codex paused for everyone (the probe's own kind when it has one), item back free", async () => {
    const { runner } = fakeRunner([{ code: 1, errorEvent: "unexpected status 400 Bad Request: The model `x` does not exist" }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log, probe: async () => "auth" });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "codex_model", attempts: 1 });
    expect(a.fails[0]!.mode).toEqual(FREE);
    expect(model.pausedFor()).toBe("auth");
    const { runner: r2 } = fakeRunner([{ code: 1, errorEvent: "The model `x` does not exist" }]);
    const m2 = routedClient({ codex: codexClient(CFG, { runner: r2, tmpRoot }), cooldownMs: 60_000, log, probe: async () => "timeout" });
    await run(m2, fakeApi());
    expect(m2.pausedFor()).toBe("model");
  });

  it("R2-M1: per-item 400/403 texts no longer read as account-wide (context window, content policy)", () => {
    const r = (o: Partial<Parameters<typeof classifyFailure>[0]>) => ({ code: 1, stdout: "", stderr: "", timedOut: false, ...o });
    expect(classifyFailure(r({}), ["unexpected status 400 Bad Request: Your input exceeds the context window of this model."])).toBe("error");
    expect(classifyFailure(r({}), ["400 Bad Request: model gpt-6.1-sol: invalid_request_error, prompt too long"])).toBe("error");
    expect(classifyFailure(r({}), ["unexpected status 403 Forbidden: This request was flagged by our content policy."])).toBe("error");
    expect(classifyFailure(r({}), ["401 Unauthorized"])).toBe("auth");
  });

  it("R2-M1: codexProbe answers null when the tiny run works, the failure kind when not", async () => {
    const ok = fakeRunner([{ text: '{"ok": true}' }]);
    expect(await codexProbe(CFG, { runner: ok.runner, tmpRoot })).toBeNull();
    expect(ok.seen[0]!.input).not.toContain(SECRET_CV);
    const bad = fakeRunner([{ code: 1, stderr: "Not logged in. Run codex login" }]);
    expect(await codexProbe(CFG, { runner: bad.runner, tmpRoot })).toBe("auth");
  });

  it("R2-M2: the runner builds the feature list itself: job list + defaults + every enabled tool-like feature, known names only", async () => {
    const jobs: CodexJob[] = [];
    const exec: CodexExecutor = async (job) => {
      jobs.push(job);
      if (job.op === "features") return { code: 0, stdout: ["shell_tool  stable  true", "unified_exec  stable  true", "apps  stable  true", "view_image  stable  true", "brand_new_tool  beta  true", "untrusted_as_tool_output  stable  true", "fast_mode  stable  true"].join("\n"), stderr: "", timedOut: false, answer: "" };
      return { code: 0, stdout: "", stderr: "", timedOut: false, answer: "" };
    };
    await handleJob(JSON.stringify({ op: "exec", prompt: "p", schema: null, model: "", effort: "", disable: ["shell_tool", "unified_exec"], timeoutMs: 5_000 }), exec);
    const sent = jobs.at(-1) as Extract<CodexJob, { op: "exec" }>;
    expect(sent.disable).toEqual(["apps", "brand_new_tool", "shell_tool", "unified_exec", "view_image"]);
    expect(sent.disable).not.toContain("untrusted_as_tool_output");
    expect(safeDisable([], "shell_tool  s  true\nunified_exec  s  false\nplugins s false")).toEqual(["plugins", "shell_tool", "unified_exec"]);
    expect(DEFAULT_CODEX_DISABLE).toContain("plugins");
  });

  it("R2-M2: a CLI that does not know shell_tool/unified_exec, or a failing features list, refuses the job (nothing runs)", async () => {
    for (const features of [{ code: 0, stdout: "shell_tool  stable  true" }, { code: 1, stdout: "" }]) {
      let ran = false;
      const exec: CodexExecutor = async (job) => {
        if (job.op === "features") return { ...features, stderr: "", timedOut: false, answer: "" };
        ran = true;
        return { code: 0, stdout: "", stderr: "", timedOut: false, answer: "" };
      };
      const r = await handleJob(JSON.stringify({ op: "tools", model: "", disable: ["shell_tool", "unified_exec"] }), exec);
      expect(r.spawnError).toMatch(/^refused/);
      expect(ran).toBe(false);
    }
  });

  it("R2-m4: a worker hang-up after the job line aborts the run and kills its process group", async () => {
    const sock = path.join(tmpRoot, "h.sock");
    const pidFile = path.join(tmpRoot, "pid");
    // A fake CLI that starts a grandchild and runs for 30 s.
    const bin = path.join(tmpRoot, "slow.sh");
    await writeFile(bin, `#!/bin/sh\nsleep 30 &\necho $! > ${pidFile}\nsleep 30\n`);
    await chmod(bin, 0o755);
    let settled: { spawnError?: string; ms: number } | null = null;
    const server = net.createServer(async (c) => {
      const t0 = Date.now();
      const { raw, hangup } = await readJobLine(c);
      const job = JSON.parse(raw) as { op: string };
      expect(job.op).toBe("version");
      const r = await spawnRunner(bin, [], "", { cwd: tmpRoot, env: { PATH: process.env.PATH }, timeoutMs: 30_000, signal: hangup });
      settled = { spawnError: r.spawnError, ms: Date.now() - t0 };
    });
    await new Promise<void>((r) => server.listen(sock, r));
    try {
      const client = net.createConnection(sock);
      await new Promise<void>((r) => client.on("connect", () => r()));
      client.write(`${JSON.stringify({ op: "version" })}\n`);
      await new Promise((r) => setTimeout(r, 400));
      client.destroy(); // the worker goes away
      for (let i = 0; i < 50 && !settled; i++) await new Promise((r) => setTimeout(r, 100));
      expect(settled).toMatchObject({ spawnError: "aborted" });
      expect(settled!.ms).toBeLessThan(5_000);
      const { readFile } = await import("node:fs/promises");
      const gpid = Number((await readFile(pidFile, "utf8")).trim());
      await new Promise((r) => setTimeout(r, 200));
      expect(() => process.kill(gpid, 0)).toThrow(); // the grandchild is gone too
    } finally {
      await new Promise((r) => server.close(r));
    }
  });

  it("F4 (replaces R2-m4): a client that half-closes without a newline is refused (no job delivered)", async () => {
    const sock = path.join(tmpRoot, "o.sock");
    let got: { raw: string; aborted: boolean } | null = null;
    const server = net.createServer({ allowHalfOpen: true }, async (c) => {
      const { raw, hangup } = await readJobLine(c);
      await new Promise((r) => setTimeout(r, 100));
      got = { raw, aborted: hangup.aborted };
      c.end("{}");
    });
    await new Promise<void>((r) => server.listen(sock, r));
    try {
      const client = net.createConnection(sock);
      client.resume();
      client.on("connect", () => client.end('{"op":"features"}'));
      await new Promise((r) => client.on("close", r));
      expect(got).toEqual({ raw: "", aborted: true });
      expect(() => parseJob("")).toThrow();
    } finally {
      await new Promise((r) => server.close(r));
    }
  });

  it("R2-m5: CODEX_MODEL must start with a letter or digit, at most 60 chars; anything else = the CLI default", () => {
    expect(loadCodexConfig({ CODEX_MODEL: "gpt-6.1-sol" }).model).toBe("gpt-6.1-sol");
    expect(loadCodexConfig({ CODEX_MODEL: "-c" }).model).toBe("");
    expect(loadCodexConfig({ CODEX_MODEL: "gpt 6" }).model).toBe("");
    expect(loadCodexConfig({ CODEX_MODEL: `a${"b".repeat(60)}` }).model).toBe("");
  });

  it("R2-m6: the start-up tool check carries the run's sandbox and effort", async () => {
    const jobs: CodexJob[] = [];
    const exec: CodexExecutor = async (job) => {
      jobs.push(job);
      if (job.op === "features") return { code: 0, stdout: "shell_tool s true\nunified_exec s true", stderr: "", timedOut: false, answer: "" };
      if (job.op === "tools") return { code: 0, stdout: "[]", stderr: "", timedOut: false, answer: "" };
      return { code: 0, stdout: "v", stderr: "", timedOut: false, answer: "" };
    };
    await codexPreflight({ ...CFG, reasoningEffort: "high" }, { executor: exec, probe: false });
    expect(jobs.find((j) => j.op === "tools")).toMatchObject({ op: "tools", effort: "high", model: CFG.model });
  });
});

describe("Codex provider: QA round 4 fixes", () => {
  it("worker QA 1: a limit reading the probe does not confirm → free codex_error, no Claude call, nothing paused", async () => {
    const { runner } = fakeRunner([{ errorEvent: "rate limit exceeded" }]);
    const claude = fakeClaude();
    let probes = 0;
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log, probe: async () => (probes++, null) });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "codex_error", attempts: 1 });
    expect(probes).toBe(1);
    expect(claude.runs()).toBe(0);
    expect(model.pausedFor()).toBeNull();
    expect(a.fails).toEqual([{ id: "prep1", reason: "codex_error", mode: FREE }]);
    expect(logs.some((l) => l.includes("not confirmed by the probe"))).toBe(true);
  });

  it("worker QA 1: a limit the probe confirms → Codex paused, the item goes to the Claude API", async () => {
    const { runner } = fakeRunner([{ errorEvent: "You've hit your usage limit." }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log, probe: async () => "limit" });
    expect(await run(model, fakeApi())).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(1);
    expect(model.pausedFor()).toBe("limit");
  });

  it("worker QA 1: the limit regex ignores a bare 429 in token counts or telemetry", () => {
    const r = (stderr: string) => classifyFailure({ code: 1, stdout: "", stderr, timedOut: false }, []);
    expect(r("tokens used: 4290 input, 429 output")).toBe("error");
    expect(r("telemetry span=429 ok")).toBe("error");
    expect(r("unexpected status 429 Too Many Requests")).toBe("limit");
    expect(r("http 429")).toBe("limit");
    expect(r("Rate limit reached for requests")).toBe("limit");
    // R5 · the bare OpenAI error code (still confirmed by the probe in the router).
    expect(r('{"error":{"code":"rate_limit_exceeded"}}')).toBe("limit");
    expect(r("rate_limit_reached")).toBe("limit");
  });

  it("worker QA 2: circuit breaker · N errors in a row on different items run the probe; a failing probe pauses with holdCodex", async () => {
    const { runner } = fakeRunner([{ code: 1, stderr: "panic: a" }, { code: 1, stderr: "panic: b" }, { code: 1, stderr: "panic: c" }]);
    let probes = 0;
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 60_000, log, breakerAfter: 3, probe: async () => (probes++, "auth") });
    for (const id of ["a", "b"]) await run(model, fakeApi(), prep(id));
    expect(probes).toBe(0);
    expect(model.pausedFor()).toBeNull();
    await run(model, fakeApi(), prep("c"));
    expect(probes).toBe(1);
    expect(model.pausedFor()).toBe("auth");
    expect(await model.claimOffer()).toEqual({ providers: ["anthropic"], holdCodex: true });
  });

  it("worker QA 2: a success resets the streak; a probe that works keeps Codex on", async () => {
    const { runner } = fakeRunner([{ code: 1, stderr: "panic" }, { code: 1, stderr: "panic" }, { text: JSON.stringify(answer) }, { code: 1, stderr: "panic" }, { code: 1, stderr: "panic" }, { code: 1, stderr: "panic" }]);
    let probes = 0;
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log, breakerAfter: 3, probe: async () => (probes++, null) });
    for (const id of ["a", "b", "ok", "c", "d"]) await run(model, fakeApi(), prep(id, ["codex"]));
    expect(probes).toBe(0);
    await run(model, fakeApi(), prep("e", ["codex"]));
    expect(probes).toBe(1);
    expect(model.pausedFor()).toBeNull();
    expect(loadCodexConfig({ CODEX_BREAKER: "5" }).breakerAfter).toBe(5);
    expect(loadCodexConfig({}).breakerAfter).toBe(3);
  });

  it("worker QA 3: a refused Codex report (403) never drops the Claude calls of the same call", async () => {
    const { runner } = fakeRunner([{ errorEvent: "usage limit reached" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    const stored: string[] = [];
    a.api.recordUsage = async (_q, _id, _k, u) => (u.some((c) => c.model.startsWith("codex-")) ? { status: 403 } : (stored.push(...u.map((c) => c.model)), { status: 200 }));
    await run(model, a);
    expect(stored).toEqual(["claude-opus-5-5"]);
  });

  it("worker QA 6: the Claude API rejecting the key marks it down; the worker does not stop and Codex keeps running", async () => {
    const { runner } = fakeRunner([{ errorEvent: "usage limit reached" }, { text: JSON.stringify(answer) }]);
    const bad: ModelClient = {
      run: async () => {
        throw new Anthropic.AuthenticationError(401, { type: "error", error: { type: "x", message: "x" } }, "x", new Headers());
      },
    };
    let t = 0;
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: bad, cooldownMs: 60_000, log, now: () => t });
    const a = fakeApi();
    expect(await run(model, a)).toEqual({ state: "requeued", reason: "claude_auth", attempts: 1 });
    expect(a.fails).toEqual([{ id: "prep1", reason: "claude_auth", mode: FREE }]);
    expect(model.claudeDown()).toBe(true);
    t += 61_000;
    expect(await model.claimOffer()).toEqual({ providers: ["codex"], holdCodex: false });
    expect(await run(model, fakeApi(), prep("p2"))).toEqual({ state: "done", attempts: 1 });
  });

  it("worker QA 8: an empty answer with exit 0 gets Codex's own retry", async () => {
    const { runner, seen } = fakeRunner([{ text: "" }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await run(model, a, prep("e", ["codex"]))).toEqual({ state: "done", attempts: 1 });
    expect(seen).toHaveLength(2);
    expect(seen[1]!.input).toContain("the answer was empty");
    expect(a.usage.flat().map((u) => u.outcome)).toEqual(["rejected", "ok"]);
  });

  it("F3: exec runs with --strict-config and the CLI's sqlite/log dirs in the run's temp dir", () => {
    const args = codexArgs({ dir: "/tmp/run-x", lastPath: "/tmp/run-x/a.txt", disable: ["shell_tool"], model: "", effort: "" });
    expect(args).toContain("--strict-config");
    expect(args).toContain('sqlite_home="/tmp/run-x"');
    expect(args).toContain('log_dir="/tmp/run-x"');
  });

  it("F1/F2: every known tool-like feature is off whatever its state; KEEP_ON and unknown names are stripped from the request", () => {
    const features = ["shell_tool  stable  true", "unified_exec  stable  false", "apply_patch_freeform  beta  false", "web_fetch  beta  false", "untrusted_as_tool_output  stable  true", "fast_mode  stable  true", "my_feature  beta  true"].join("\n");
    const out = safeDisable(["untrusted_as_tool_output", "fast_mode", "my_feature", "shell_tool"], features);
    expect(out).toEqual(["apply_patch_freeform", "shell_tool", "unified_exec", "web_fetch"]);
  });

  it("F1: the runner refuses an exec when the model would still see a tool", async () => {
    const jobs: CodexJob[] = [];
    const exec: CodexExecutor = async (job) => {
      jobs.push(job);
      if (job.op === "features") return { code: 0, stdout: CLI_FEATURES, stderr: "", timedOut: false, answer: "" };
      if (job.op === "tools") return { code: 0, stdout: JSON.stringify({ tools: [{ type: "function", name: "exec_command" }] }), stderr: "", timedOut: false, answer: "" };
      throw new Error("exec must not run");
    };
    const r = await handleJob(JSON.stringify({ op: "exec", prompt: "p", schema: null, model: "", effort: "", disable: ["shell_tool", "unified_exec"], timeoutMs: 1000 }), exec);
    expect(r.spawnError).toMatch(/^refused.*tools visible: exec_command/);
    expect(jobs.map((j) => j.op)).toEqual(["features", "tools"]);
    const bad = await handleJob(JSON.stringify({ op: "exec", prompt: "p", schema: null, model: "", effort: "", disable: ["shell_tool", "unified_exec"], timeoutMs: 1000 }), async (job) =>
      job.op === "features" ? { code: 0, stdout: CLI_FEATURES, stderr: "", timedOut: false, answer: "" } : { code: 0, stdout: "not json", stderr: "", timedOut: false, answer: "" });
    expect(bad.spawnError).toMatch(/tool check unreadable/);
  });

  it("F5: no job line within the read deadline → refused; F4: oversize/no newline → refused", async () => {
    expect(JOB_READ_TIMEOUT_MS).toBe(10_000);
    const { PassThrough } = await import("node:stream");
    const silent = new PassThrough();
    const t0 = Date.now();
    const r = await readJobLine(silent, 100);
    expect(r.raw).toBe("");
    expect(r.hangup.aborted).toBe(true);
    expect(Date.now() - t0).toBeLessThan(2_000);
    const ok = new PassThrough();
    const p = readJobLine(ok, 1_000);
    ok.write('{"op":"features"}\n');
    expect((await p).raw).toBe('{"op":"features"}');
  });
});

describe("Codex provider: the soji-codex units (round 4 hardening, text only)", () => {
  it("S2/S3/S4: hardening lines, a shared slice with one memory cap, the pinned CLI version", async () => {
    const { readFile } = await import("node:fs/promises");
    const root = path.join(__dirname, "../../ops/world-vps");
    const unit = await readFile(path.join(root, "soji-codex@.service"), "utf8");
    for (const l of ["UMask=0077", "ProtectClock=true", "ProtectHostname=true", "LockPersonality=true", "RestrictRealtime=true", "RemoveIPC=true", "PrivateIPC=true", "TasksMax=256", "LimitCORE=0", "TemporaryFileSystem=/opt:ro", "BindReadOnlyPaths=/opt/soji-ai-worker/app", "Slice=soji-codex.slice"])
      expect(unit.split("\n")).toContain(l);
    expect(unit).toMatch(/Rollback order/);
    // bwrap (Codex's Linux sandbox) under the unit: user namespaces, @mount, rtnetlink, and nothing that hides /proc.
    const lines = unit.split("\n");
    for (const l of ["SystemCallFilter=@system-service", "SystemCallFilter=@mount", "RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK", "NoNewPrivileges=true"]) expect(lines).toContain(l);
    for (const k of ["RestrictNamespaces", "PrivateUsers", "ProtectKernelTunables", "ProtectKernelLogs", "ProtectProc", "ProcSubset"]) expect(lines.some((l) => l.startsWith(`${k}=`)), k).toBe(false);
    const aa = await readFile(path.join(root, "apparmor-soji-bwrap"), "utf8");
    expect(aa).toMatch(/^abi <abi\/4\.0>,$/m);
    expect(aa).toMatch(/^profile soji-bwrap \/usr\/bin\/bwrap flags=\(unconfined\) \{$/m);
    expect(aa).toMatch(/^\s+userns,$/m);
    expect(aa).toMatch(/include if exists <local\/soji-bwrap>/);
    const slice = await readFile(path.join(root, "soji-codex.slice"), "utf8");
    expect(slice).toMatch(/^\[Slice\]\nMemoryMax=\d+G$/m);
    expect(slice.split("\n")).toContain("TasksMax=512");
    const readme = await readFile(path.join(__dirname, "README.md"), "utf8");
    expect(readme).toContain("npm i -g @openai/codex@0.172.0");
    expect(readme).toContain("grep -rla");
    expect(readme).not.toContain("grep -rIl");
    expect(readme).toContain("apt-get install -y bubblewrap");
    expect(readme).toMatch(/start-up check fails with no clear cause, check `TasksMax` first/);
    expect(readme).toContain("apparmor_parser -r /etc/apparmor.d/soji-bwrap");
    expect(readme).toContain("apparmor_parser -R /etc/apparmor.d/soji-bwrap && rm /etc/apparmor.d/soji-bwrap");
    expect(readme).toContain("useradd --system --home-dir /var/lib/soji-codex/home");
    expect(readme).toContain("sudo -u soji-codex env -i PATH=/usr/local/bin:/usr/bin:/bin CODEX_HOME=/var/lib/soji-codex/home HOME=/var/lib/soji-codex/home codex login --device-auth");
    // Round 6: bwrap only for soji-codex (M1), right after useradd; the bundled-bwrap check; the L2 order.
    const add = "dpkg-statoverride --update --add root soji-codex 0750 /usr/bin/bwrap";
    const rev = "dpkg-statoverride --remove /usr/bin/bwrap && chmod 755 /usr/bin/bwrap";
    expect(readme).toContain(add);
    expect(readme).toContain(rev);
    expect(readme.indexOf(add)).toBeGreaterThan(readme.indexOf("useradd --system"));
    expect(readme.indexOf(add)).toBeLessThan(readme.indexOf("npm i -g @openai/codex"));
    expect(aa).toContain(add);
    expect(aa).toContain(rev);
    expect(unit).toContain(add);
    expect(unit).not.toMatch(/at most 64 tasks/);
    expect(readme).toContain("codex-resources/bwrap");
    expect(readme).toMatch(/strace -f -e trace=execve/);
    expect(readme).toMatch(/It must show\s+`\/usr\/bin\/bwrap`/);
    expect(readme.indexOf("ProtectProc=invisible")).toBeGreaterThan(-1);
    expect(readme.indexOf("ProtectProc=invisible")).toBeLessThan(readme.indexOf("ProtectKernelLogs=true"));
  });
});
