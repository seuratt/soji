import type { BetaMessage } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { chmod, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SojiApi } from "./api";
import { classifyFailure, codexArgs, codexClient, codexModelLabel, codexPreflight, parseEvents, spawnRunner, type CodexRunner } from "./codex";
import { ConfigError, describeConfig, loadCodexConfig, loadConfig, type CodexConfig } from "./config";
import { extractJsonObject, validateAgainstSchema } from "./json-check";
import { jsonOf, usageOf, type ModelClient } from "./model";
import { processItem } from "./process";
import { routedClient } from "./router";
import { JOB_PREP_SCHEMA } from "./schemas";
import type { CallUsage, FailMode, JobPrepItem, Verification } from "./types";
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
const prep = (id = "prep1"): JobPrepItem => ({
  id, mode: "full", docLanguage: "en", messageLanguage: "pt", note: null,
  job: { title: "Spreadsheet QA", company: "Mercor", text: "Review AI workbooks." },
  cv, instructions: { rules: ["Never invent."], output: "{}" }, claimToken: "tok",
});
const answer = { headline: "QA analyst for spreadsheets", summary: "Five years testing spreadsheets.", skills: ["Excel", "SQL"], bullets: [["Tested 40 workbooks a month", "Wrote test plans"]], message: "Olá", notes: [], gaps: [], changes: [{ field: "headline", role: 0, bullet: 0, before: "QA analyst", after: "QA analyst for spreadsheets", why: "A vaga pede QA." }], injectionSuspected: false };

const CFG: CodexConfig = { ...loadCodexConfig({}), model: "gpt-5.5-codex", timeoutMs: 60_000 };
const LABEL = "codex-gpt-5.5-codex";

type Step = { text?: string; usage?: { input_tokens: number; cached_input_tokens: number; output_tokens: number }; code?: number; stderr?: string; errorEvent?: string; timedOut?: boolean; spawnError?: string };
function fakeRunner(steps: Step[]) {
  const seen: { args: string[]; input: string; env: Record<string, string | undefined>; cwd: string }[] = [];
  const runner: CodexRunner = async (_bin, args, input, opts) => {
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

function fakeApi(o: { claims?: JobPrepItem[] } = {}) {
  const usage: CallUsage[][] = [];
  const fails: { reason: string; mode: FailMode }[] = [];
  const submits: { result: unknown; verification?: Verification }[] = [];
  let claims = 0;
  let attempts = 0;
  const api: SojiApi = {
    claimJobPreps: async () => (claims++, o.claims ?? []),
    claimCvAi: async () => [],
    recordUsage: async (_q, _id, _k, u) => (usage.push([...u]), { status: 200 }),
    extend: async () => ({ status: 200 }),
    precheck: async () => ({ status: 200, ok: true, verifierInput: { kind: "JOB_PREP", source: "s", output: "o" } }),
    submit: async (_q, _id, result, verification) => (submits.push({ result, verification }), { status: 200, ok: true }),
    fail: async (_q, _id, reason, mode) => {
      fails.push({ reason, mode });
      attempts++;
      return { status: 200, retry: !!mode.again && attempts < 3 };
    },
  };
  return { api, usage, fails, submits, claims: () => claims };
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

describe("Codex provider: runs", () => {
  it("success: read-only, ephemeral, no tools, prompt on stdin, allow-listed env; usage recorded as codex-<model>; temp dir removed", async () => {
    const { runner, seen } = fakeRunner([{ text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot, env: { PATH: "/usr/bin", HOME: "/h", CODEX_HOME: "/c", ANTHROPIC_API_KEY: "sk-ant-x", APP_AGENT_API_KEY: "agent", OPENAI_API_KEY: "sk-openai" } }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const { api, usage, submits } = fakeApi();
    const out = await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep, log, verifier: true });
    expect(out).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(0);
    const { args, input, env } = seen[0]!;
    expect(args.slice(0, 2)).toEqual(["exec", "--json"]);
    for (const a of ["--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules", 'approval_policy="never"', 'web_search="disabled"', "--output-schema"]) expect(args).toContain(a);
    expect(args[args.indexOf("--sandbox") + 1]).toBe("read-only");
    expect(args.filter((_, i) => args[i - 1] === "--disable")).toEqual(expect.arrayContaining(["shell_tool", "unified_exec", "apps", "browser_use"]));
    expect(args[args.indexOf("-m") + 1]).toBe("gpt-5.5-codex");
    expect(args.at(-1)).toBe("-");
    expect(args.join(" ")).not.toContain(SECRET_CV); // the CV goes on stdin only
    expect(input).toContain(SECRET_CV);
    expect(input).toContain("ONE JSON object");
    expect(env).toMatchObject({ PATH: "/usr/bin", HOME: "/h", CODEX_HOME: "/c" });
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.APP_AGENT_API_KEY).toBeUndefined();
    expect(env.OPENAI_API_KEY).toBeUndefined();
    expect(usage).toEqual([
      [{ model: LABEL, attempt: 1, call: 0, outcome: "ok", inputTokens: 1000, outputTokens: 900, cacheReadTokens: 200, cacheWriteTokens: 0 }],
      [{ model: "claude-haiku-5-5", attempt: 0, call: 1, outcome: "ok", inputTokens: 100, outputTokens: 2000, cacheReadTokens: 0, cacheWriteTokens: 0 }],
    ]);
    // The verifier stays on the Claude API (Haiku).
    expect(claude.verifies()).toBe(1);
    expect(submits[0]!.verification).toMatchObject({ status: "ok" });
    expect(await readdir(tmpRoot)).toEqual([]);
  });

  it("invalid JSON, then one retry with the validation errors, then a valid answer", async () => {
    const { runner, seen } = fakeRunner([{ text: "Sure! Here is the CV you asked for." }, { text: "```json\n" + JSON.stringify(answer) + "\n```" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const { api, usage } = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 1 });
    expect(seen).toHaveLength(2);
    expect(seen[1]!.input).toContain("could not be used");
    expect(seen[1]!.input).toContain("the answer has no JSON object");
    expect(claude.runs()).toBe(0);
    expect(usage[0]!.map((u) => [u.model, u.outcome])).toEqual([[LABEL, "rejected"], [LABEL, "ok"]]);
  });

  it("a schema violation is named in the retry (path, not text)", async () => {
    const bad = { ...answer, extra: "x" } as Record<string, unknown>;
    delete bad.gaps;
    const { runner, seen } = fakeRunner([{ text: JSON.stringify(bad) }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: fakeClaude().client, cooldownMs: 1_800_000, log });
    const { api } = fakeApi();
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep, log, verifier: false });
    expect(seen[1]!.input).toContain('$: missing property "gaps"');
    expect(seen[1]!.input).toContain('$: unexpected property "extra"');
  });

  it("invalid twice → the item goes to the Claude API; both Codex runs are recorded", async () => {
    const { runner } = fakeRunner([{ text: "no" }, { text: "{\"headline\": 1}" }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 1_800_000, log });
    const { api, usage } = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(1);
    expect(usage[0]!.map((u) => [u.model, u.outcome, u.call])).toEqual([[LABEL, "rejected", 0], [LABEL, "rejected", 1], ["claude-opus-5-5", "ok", 2]]);
    expect(logs.some((l) => /codex invalid on JOB_PREP: provider switch/.test(l))).toBe(true);
  });

  it("usage limit → Claude API fallback + cool-down: Codex is not tried again until the cool-down is over", async () => {
    let t = 1_000_000;
    const { runner, seen } = fakeRunner([{ errorEvent: "You've hit your usage limit. Try again in 3 hours." }, { text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 30 * 60_000, log, now: () => t });
    const a = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep("p1") }, { api: a.api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 1 });
    expect(a.usage[0]!.map((u) => [u.model, u.outcome])).toEqual([[LABEL, "error"], ["claude-opus-5-5", "ok"]]);
    expect(model.cooldownUntil()).toBe(t + 30 * 60_000);
    expect(logs.some((l) => /codex limit: Codex paused for 30 min, items go to the Claude API/.test(l))).toBe(true);
    // During the cool-down: straight to the Claude API, Codex untouched.
    t += 10 * 60_000;
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep("p2") }, { api: fakeApi().api, model, sleep: noSleep, log, verifier: false });
    expect(seen).toHaveLength(1);
    expect(claude.runs()).toBe(2);
    // After it: Codex again.
    t += 21 * 60_000;
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep("p3") }, { api: fakeApi().api, model, sleep: noSleep, log, verifier: false });
    expect(seen).toHaveLength(2);
    expect(claude.runs()).toBe(2);
    expect(logs.some((l) => /cool-down over \(limit\)/.test(l))).toBe(true);
  });

  it("expired login → Claude API fallback + cool-down, with the login hint in the log", async () => {
    const { runner } = fakeRunner([{ code: 1, stderr: "Error: Your access token could not be refreshed. Please log in again." }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const { api } = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 1 });
    expect(claude.runs()).toBe(1);
    expect(model.cooldownUntil()).toBeGreaterThan(0);
    expect(logs.some((l) => l.includes("codex auth") && l.includes("codex login --device-auth"))).toBe(true);
  });

  it("timeout → Claude API fallback, no cool-down (the next item tries Codex again)", async () => {
    const { runner, seen } = fakeRunner([{ timedOut: true, code: null as unknown as number }, { text: JSON.stringify(answer) }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep("a") }, { api: fakeApi().api, model, sleep: noSleep, log, verifier: false });
    expect(claude.runs()).toBe(1);
    expect(model.cooldownUntil()).toBe(0);
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep("b") }, { api: fakeApi().api, model, sleep: noSleep, log, verifier: false });
    expect(seen).toHaveLength(2);
    expect(claude.runs()).toBe(1);
  });

  it("an item that fell back stays on the Claude API for its re-ask (no mixing)", async () => {
    const { runner, seen } = fakeRunner([{ timedOut: true }]);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    let n = 0;
    a.api.submit = async () => (n++ === 0 ? { status: 422, ok: false, retry: true, issues: ["new_number"] } : { status: 200, ok: true });
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: a.api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 2 });
    expect(seen).toHaveLength(1);
    expect(claude.runs()).toBe(2);
  });
});

describe("Codex provider: Codex only (no ANTHROPIC_API_KEY)", () => {
  it("config: starts with AI_PROVIDER=codex and no key; verifier skipped; never prints keys", () => {
    const c = loadConfig({ AI_PROVIDER: "codex", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "agent-secret", CODEX_MODEL: "gpt-5.5-codex", CODEX_COOLDOWN_MS: "600000" });
    expect(c.provider).toBe("codex");
    expect(c.anthropicApiKey).toBe("");
    expect(c.verifier).toBe(false);
    expect(c.codex).toMatchObject({ bin: "codex", model: "gpt-5.5-codex", cooldownMs: 600_000, timeoutMs: 420_000, outputSchema: true });
    expect(describeConfig(c)).toContain("fallback=none");
    expect(describeConfig(c)).not.toContain("agent-secret");
    const both = loadConfig({ AI_PROVIDER: "codex", ANTHROPIC_API_KEY: "sk-ant-k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" });
    expect(both.verifier).toBe(true);
    expect(describeConfig(both)).toContain("fallback=claude-api");
    expect(describeConfig(both)).not.toContain("sk-ant-k");
  });

  it("config: unset or anthropic keeps today's behaviour; anything else is refused", () => {
    expect(() => loadConfig({ SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ AI_PROVIDER: "anthropic", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ AI_PROVIDER: "openai", ANTHROPIC_API_KEY: "k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(ConfigError);
    const c = loadConfig({ ANTHROPIC_API_KEY: "k", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" });
    expect(c.provider).toBe("anthropic");
    expect(describeConfig(c)).not.toContain("codex");
  });

  it("limit → back to the queue (retry), Codex paused, and the loop claims nothing during the cool-down", async () => {
    let t = 0;
    const { runner } = fakeRunner([{ errorEvent: "Rate limit reached for requests (429)" }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log, now: () => t });
    expect(model.verify).toBeUndefined();
    const a = fakeApi({ claims: [prep()] });
    const out = await runOnce({ api: a.api, model, batch: 1, pollBusyMs: 1, pollIdleMs: 1, log, sleep: noSleep, verifier: false });
    expect(out).toEqual([{ state: "failed", reason: "codex_limit", attempts: 1 }]);
    expect(a.fails).toEqual([{ reason: "codex_limit", mode: { retry: true } }]);
    expect(a.usage).toEqual([[expect.objectContaining({ model: LABEL, outcome: "error" })]]);
    expect(logs.some((l) => l.includes("no fallback (Codex only), claiming nothing"))).toBe(true);
    // Paused: nothing is claimed.
    expect(model.available!()).toBe(false);
    expect(await runOnce({ api: a.api, model, batch: 1, pollBusyMs: 1, pollIdleMs: 1, log, sleep: noSleep, verifier: false })).toEqual([]);
    expect(a.claims()).toBe(1); // claimed once, then nothing while paused
    t += 61_000;
    expect(model.available!()).toBe(true);
    const out2 = await runOnce({ api: a.api, model, batch: 1, pollBusyMs: 1, pollIdleMs: 1, log, sleep: noSleep, verifier: false });
    expect(out2).toEqual([{ state: "done", attempts: 1 }]);
  });

  it("success is submitted with verification skipped", async () => {
    const { runner } = fakeRunner([{ text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi();
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: a.api, model, sleep: noSleep, log, verifier: false });
    expect(a.submits[0]!.verification).toEqual({ status: "skipped" });
  });

  it("invalid twice → the normal no_json attempt (the server counts it and decides)", async () => {
    const { runner } = fakeRunner([{ text: "x" }, { text: "y" }, { text: JSON.stringify(answer) }]);
    const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
    const a = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: a.api, model, sleep: noSleep, log, verifier: false })).toEqual({ state: "done", attempts: 2 });
    expect(a.fails).toEqual([{ reason: "no_json", mode: { retry: false, again: true } }]);
    expect(a.usage.flat().map((u) => u.outcome)).toEqual(["rejected", "rejected", "ok"]);
  });

  it("timeout and expired login → back to the queue", async () => {
    for (const step of [{ timedOut: true }, { code: 1, stderr: "401 Unauthorized" }] as Step[]) {
      const { runner } = fakeRunner([step]);
      const model = routedClient({ codex: codexClient(CFG, { runner, tmpRoot }), cooldownMs: 60_000, log });
      const a = fakeApi();
      const out = await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: a.api, model, sleep: noSleep, log, verifier: false });
      expect(out.state).toBe("failed");
      expect(a.fails[0]!.mode).toEqual({ retry: true });
    }
  });
});

describe("Codex provider: the real spawn path with a fake binary", () => {
  const writeBin = async (dir: string, body: string) => {
    const p = path.join(dir, "fake-codex.mjs");
    await writeFile(p, `#!/usr/bin/env node\n${body}`);
    await chmod(p, 0o755);
    return p;
  };

  it("a fake `codex` that reads stdin and writes the -o file; forbidden env never reaches it", async () => {
    const bin = await writeBin(
      tmpRoot,
      `
const args = process.argv.slice(2);
if (args[0] === "--version") { console.log("codex-cli 9.9.9"); process.exit(0); }
if (args[0] === "features") { console.log("shell_tool  stable  true\\napps  stable  true"); process.exit(0); }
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
    const pre = await codexPreflight(cfg, spawnRunner, { PATH: process.env.PATH });
    expect(pre).toMatchObject({ ok: true, version: "codex-cli 9.9.9", disable: ["shell_tool", "apps"] });
    expect(pre.dropped).toContain("browser_use");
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

  it("missing binary: no call recorded, Codex paused, item to the Claude API", async () => {
    const missing = { ...CFG, bin: path.join(tmpRoot, "nope", "codex") };
    const r = await spawnRunner(missing.bin, ["--version"], "", { cwd: tmpRoot, env: {}, timeoutMs: 1000 });
    expect(classifyFailure(r, [])).toBe("missing");
    expect((await codexPreflight(missing)).ok).toBe(false);
    const claude = fakeClaude();
    const model = routedClient({ codex: codexClient(missing, { tmpRoot }), anthropic: claude.client, cooldownMs: 60_000, log });
    const a = fakeApi();
    await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: a.api, model, sleep: noSleep, log, verifier: false });
    expect(a.usage[0]!.map((u) => u.model)).toEqual(["claude-opus-5-5"]);
    expect(model.cooldownUntil()).toBeGreaterThan(0);
  });
});

describe("Codex provider: helpers", () => {
  it("JSON extraction: whole text, fenced, embedded in prose; nothing when absent", () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObject('Here:\n```json\n{"a":"}"}\n```')).toEqual({ a: "}" });
    expect(extractJsonObject('Answer: {"a":{"b":"x\\"}"}} trailing')).toEqual({ a: { b: 'x"}' } });
    expect(extractJsonObject("[1,2]")).toBeNull();
    expect(extractJsonObject("no json")).toBeNull();
  });

  it("schema validation names paths and types, never values", () => {
    expect(validateAgainstSchema(answer, JOB_PREP_SCHEMA)).toEqual([]);
    const errs = validateAgainstSchema({ ...answer, bullets: [[1]], changes: [{ ...answer.changes[0], field: "title" }], injectionSuspected: "no" }, JOB_PREP_SCHEMA);
    expect(errs).toEqual(['$.bullets[0][0]: must be a string', '$.changes[0].field: must be one of "headline", "summary", "skills", "bullet"', "$.injectionSuspected: must be true or false"]);
  });

  it("failure classes: limit, auth, missing, error", () => {
    const r = (o: Partial<Parameters<typeof classifyFailure>[0]>) => ({ code: 1, stdout: "", stderr: "", timedOut: false, ...o });
    expect(classifyFailure(r({}), ["You've hit your usage limit. Upgrade to Pro or try again later."])).toBe("limit");
    expect(classifyFailure(r({ stderr: "stream error: 429 Too Many Requests" }), [])).toBe("limit");
    expect(classifyFailure(r({ stderr: "Not logged in. Run codex login" }), [])).toBe("auth");
    expect(classifyFailure(r({}), ["refresh token was revoked"])).toBe("auth");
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

  it("labels and args: model label fits the server's usage format; no model flag when unset; schema off", () => {
    expect(codexModelLabel("")).toBe("codex-default");
    expect(codexModelLabel("GPT-5.5 Codex")).toBe("codex-gpt-5.5-codex");
    expect(codexModelLabel("x".repeat(80))).toMatch(/^[a-z0-9.-]{3,40}$/);
    const args = codexArgs({ ...CFG, model: "", outputSchema: false, reasoningEffort: "high" }, { dir: "/d", lastPath: "/d/a.txt" });
    expect(args).not.toContain("-m");
    expect(args).not.toContain("--output-schema");
    expect(args).toContain('model_reasoning_effort="high"');
  });
});
