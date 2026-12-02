import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessage } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { describe, expect, it } from "vitest";
import type { SojiApi } from "./api";
import { ConfigError, describeConfig, loadConfig } from "./config";
import { buildParams, jsonOf, usageOf, type ModelClient, type ModelRequest } from "./model";
import { contactProblem } from "./privacy";
import { FatalWorkerError, processItem } from "./process";
import { systemPrompt, userPayload } from "./prompts";
import { JOB_PREP_SCHEMA, TEXT_SCHEMA, CV_AI_SCHEMA, CV_CREATE_SCHEMA } from "./schemas";
import type { CallUsage, CvAiItem, JobPrepItem, ResultReply } from "./types";
import { runOnce } from "./worker";

/** APP-556 · the worker against a FAKE model client and a fake SOJI server. No network, no key, no cost. */
const KEY = "sk-ant-test-not-a-real-key";
const cfg = loadConfig({ ANTHROPIC_API_KEY: KEY, SOJI_BASE_URL: "http://localhost:3043", APP_AGENT_API_KEY: "agent" });

const cv = {
  headline: "QA analyst", summary: "Five years testing spreadsheets.",
  experience: [{ company: "Acme", title: "QA Analyst", start: "2020", end: "Present", location: "Lisbon", bullets: ["Tested 40 workbooks a month", "Wrote test plans"] }],
  education: [{ institution: "Uni Lisboa", degree: "BSc Maths", year: "2019" }],
  skills: ["Excel", "SQL"], languages: [{ language: "Portuguese", level: "Native" }], certifications: [],
};
const prep = (o: Partial<JobPrepItem> = {}): JobPrepItem => ({
  id: "prep1", mode: "full", docLanguage: "en", messageLanguage: "pt", note: null,
  job: { title: "Spreadsheet QA", company: "Mercor", text: "Review AI workbooks. Contact jobs@mercor.com or https://mercor.com" },
  cv, instructions: { rules: ["Never invent."], output: "{}" }, ...o,
});
const cvItem = (o: Partial<CvAiItem> = {}): CvAiItem => ({
  id: "cv1", kind: "REVIEW", locale: "pt", docLocale: "en", targetLocale: null, profile: { targetRoles: ["qa"], languages: [], country: "PT" },
  doc: { ...cv, links: [] }, engine: null, instructions: { rules: ["Keep roles."] }, ...o,
});
const answer = { headline: "QA analyst for spreadsheets", summary: "Five years testing spreadsheets.", skills: ["Excel", "SQL"], bullets: [["Tested 40 workbooks a month", "Wrote test plans"]], message: "Olá…", notes: [], gaps: [], injectionSuspected: false };

const msg = (o: { stop?: BetaMessage["stop_reason"]; json?: unknown; model?: string; category?: string } = {}): BetaMessage =>
  ({
    id: "m", type: "message", role: "assistant", model: o.model ?? "claude-opus-5-5", stop_reason: o.stop ?? "end_turn", stop_sequence: null,
    stop_details: o.stop === "refusal" ? { type: "refusal", category: o.category ?? "cyber", explanation: null } : null,
    content: o.json === undefined ? [] : [{ type: "text", text: JSON.stringify(o.json), citations: null }],
    usage: { input_tokens: 100, output_tokens: 2000, cache_read_input_tokens: 1500, cache_creation_input_tokens: 0 },
  }) as unknown as BetaMessage;

function fakeModel(replies: (BetaMessage | Error)[]) {
  const requests: ModelRequest[] = [];
  const model: ModelClient = {
    async run(req) {
      requests.push(JSON.parse(JSON.stringify(req)));
      const r = replies.shift();
      if (!r) throw new Error("no more fake replies");
      if (r instanceof Error) throw r;
      return { message: r, json: jsonOf(r), usage: usageOf(r) };
    },
  };
  return { model, requests };
}
function fakeApi(replies: ResultReply[] = [], claims: { preps?: JobPrepItem[]; cvs?: CvAiItem[] } = {}) {
  const submits: { queue: string; id: string; result: Record<string, unknown>; usage: CallUsage[] }[] = [];
  const fails: { queue: string; id: string; reason: string; retry: boolean; usage: CallUsage[] }[] = [];
  const api: SojiApi = {
    claimJobPreps: async () => claims.preps ?? [],
    claimCvAi: async () => claims.cvs ?? [],
    submit: async (queue, id, result, usage) => (submits.push({ queue, id, result: result as Record<string, unknown>, usage: [...usage] }), replies.shift() ?? { status: 200, ok: true }),
    fail: async (queue, id, reason, retry, usage) => (fails.push({ queue, id, reason, retry, usage: [...usage] }), { status: 200 }),
  };
  return { api, submits, fails };
}
const noSleep = async () => undefined;

describe("AI worker (APP-556) with a fake client", () => {
  it("success: one call, the result and its usage go to the server", async () => {
    const { model, requests } = fakeModel([msg({ json: answer })]);
    const { api, submits, fails } = fakeApi();
    const out = await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep });
    expect(out).toEqual({ state: "done", attempts: 1 });
    expect(requests).toHaveLength(1);
    expect(fails).toHaveLength(0);
    expect(submits[0]!.result).toEqual(answer);
    // Usage storage: tokens, cache and model of every call travel with the result (the server stores them in AiUsage).
    expect(submits[0]!.usage).toEqual([{ model: "claude-opus-5-5", attempt: 1, outcome: "ok", inputTokens: 100, outputTokens: 2000, cacheReadTokens: 1500, cacheWriteTokens: 0 }]);
  });

  it("422 with retry: asks again with the checker's reasons, at most 3 attempts in all", async () => {
    const { model, requests } = fakeModel([msg({ json: answer }), msg({ json: answer }), msg({ json: answer })]);
    const { api, submits } = fakeApi([{ status: 422, ok: false, retry: true, issues: ["new_number"] }, { status: 422, ok: false, retry: true, issues: ["new_skill"] }, { status: 422, ok: false, retry: false, issues: ["new_skill"] }]);
    const out = await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep });
    expect(out).toEqual({ state: "rejected", attempts: 3 });
    expect(requests).toHaveLength(3);
    const second = requests[1]!.messages;
    expect(second.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(JSON.stringify(second[2])).toContain("a number that is not in the source");
    expect(JSON.stringify(requests[2]!.messages.at(-1))).toContain("a skill that the source never states");
    // Each submission carries only its own call (the earlier ones were already stored).
    expect(submits.map((s) => s.usage.map((u) => u.attempt))).toEqual([[1], [2], [3]]);
  });

  it("422 then success on the second attempt", async () => {
    const { model } = fakeModel([msg({ json: answer }), msg({ json: answer })]);
    const { api } = fakeApi([{ status: 422, ok: false, retry: true, issues: ["placeholder"] }, { status: 200, ok: true }]);
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep })).toEqual({ state: "done", attempts: 2 });
  });

  it("refusal: reported once, no retry, usage kept with the failure", async () => {
    const { model, requests } = fakeModel([msg({ stop: "refusal", category: "bio" })]);
    const { api, submits, fails } = fakeApi();
    const out = await processItem({ queue: "CV_AI", kind: "REVIEW", item: cvItem() }, { api, model, sleep: noSleep });
    expect(out).toEqual({ state: "failed", reason: "refusal:bio", attempts: 1 });
    expect(requests).toHaveLength(1);
    expect(submits).toHaveLength(0);
    expect(fails).toEqual([{ queue: "CV_AI", id: "cv1", reason: "refusal:bio", retry: false, usage: [expect.objectContaining({ outcome: "refusal" })] }]);
  });

  it("max_tokens: one more try with twice the room, then a failure without retry", async () => {
    const { model, requests } = fakeModel([msg({ stop: "max_tokens" }), msg({ stop: "max_tokens" })]);
    const { api, fails } = fakeApi();
    const out = await processItem({ queue: "JOB_PREP", kind: "MESSAGE", item: prep({ mode: "message" }) }, { api, model, sleep: noSleep });
    expect(out).toMatchObject({ state: "failed", reason: "max_tokens" });
    expect(requests.map((r) => r.maxTokens)).toEqual([undefined, 32_000]);
    expect(fails[0]).toMatchObject({ reason: "max_tokens", retry: false });
    expect(fails[0]!.usage.map((u) => u.outcome)).toEqual(["max_tokens", "max_tokens"]);
  });

  it("max_tokens once, then a good answer", async () => {
    const { model } = fakeModel([msg({ stop: "max_tokens" }), msg({ json: answer })]);
    const { api, submits } = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep })).toEqual({ state: "done", attempts: 1 });
    expect(submits[0]!.usage.map((u) => u.outcome)).toEqual(["max_tokens", "ok"]);
  });

  it("injection flag: submitted once (the server fails it and alerts the owner), never asked again", async () => {
    const { model, requests } = fakeModel([msg({ json: { ...answer, injectionSuspected: true } })]);
    const { api, submits } = fakeApi([{ status: 422, ok: false, retry: false, issues: ["injection"] }]);
    const out = await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep });
    expect(out).toEqual({ state: "rejected", attempts: 1 });
    expect(requests).toHaveLength(1);
    expect(submits[0]!.usage[0]!.outcome).toBe("injection");
  });

  it("cost cap: the server's claim is empty, so no model call is made", async () => {
    const { model, requests } = fakeModel([]);
    const { api } = fakeApi();
    expect(await runOnce({ api, model, batch: 2, pollBusyMs: 1, pollIdleMs: 1, log: () => undefined })).toEqual([]);
    expect(requests).toHaveLength(0);
  });

  it("rate limit and overload: backoff and retry; a bad request fails without retry", async () => {
    const h = new Headers();
    const rl = new Anthropic.RateLimitError(429, { type: "error", error: { type: "rate_limit_error", message: "x" } }, "x", h);
    const slept: number[] = [];
    const { model } = fakeModel([rl, msg({ json: answer })]);
    const { api } = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: async (ms) => void slept.push(ms), backoff: [5, 10] })).toEqual({ state: "done", attempts: 1 });
    expect(slept).toEqual([5]);
    const bad = new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "x" } }, "x", h);
    const second = fakeModel([bad]);
    const f = fakeApi();
    expect(await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api: f.api, model: second.model, sleep: noSleep })).toMatchObject({ state: "failed", reason: "api_400" });
    expect(f.fails[0]).toMatchObject({ retry: false });
  });

  it("a rejected key stops the worker and gives the item back (retry)", async () => {
    const auth = new Anthropic.AuthenticationError(401, { type: "error", error: { type: "authentication_error", message: "x" } }, "x", new Headers());
    const { model } = fakeModel([auth]);
    const { api, fails } = fakeApi();
    await expect(processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item: prep() }, { api, model, sleep: noSleep })).rejects.toBeInstanceOf(FatalWorkerError);
    expect(fails[0]).toMatchObject({ reason: "api_401", retry: true });
  });

  it("privacy: a CV with an e-mail, a phone or a link never reaches the model", async () => {
    for (const bad of ["mail me: ana@example.com", "call +351 912 345 678", "see https://ana.dev"]) {
      const item = prep({ cv: { ...cv, summary: bad } });
      expect(contactProblem(item)).not.toBeNull();
      const { model, requests } = fakeModel([msg({ json: answer })]);
      const { api, fails } = fakeApi();
      expect((await processItem({ queue: "JOB_PREP", kind: "JOB_PREP", item }, { api, model, sleep: noSleep })).state).toBe("failed");
      expect(requests).toHaveLength(0);
      expect(fails[0]!.retry).toBe(false);
    }
    // Years, counts and the company's own contact in the job ad are fine.
    expect(contactProblem(prep())).toBeNull();
    expect(contactProblem(cvItem({ doc: { ...cv, links: ["https://linkedin.com/in/x"] } }))).toBe("contact_link");
  });
});

describe("AI worker request shape (APP-556)", () => {
  it("Opus 5.5 for CV kinds, Sonnet 5.5 for text; adaptive thinking; effort; schema; cached system; fallbacks", () => {
    const p = buildParams(cfg, { kind: "JOB_PREP", system: "S", messages: [] });
    expect(p.model).toBe("claude-opus-5-5");
    expect(p.thinking).toEqual({ type: "adaptive" });
    expect(p.output_config).toEqual({ effort: "medium", format: { type: "json_schema", schema: JOB_PREP_SCHEMA } });
    expect(p.system).toEqual([{ type: "text", text: "S", cache_control: { type: "ephemeral" } }]);
    expect(p.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(p.fallbacks).toBe("default");
    expect(p.max_tokens).toBe(32_000);
    for (const k of ["MESSAGE", "LETTER"] as const) expect(buildParams(cfg, { kind: k, system: "S", messages: [] })).toMatchObject({ model: "claude-sonnet-5-5", max_tokens: 16_000, output_config: { format: { schema: TEXT_SCHEMA } } });
    expect(buildParams(cfg, { kind: "REVIEW", system: "S", messages: [] }).output_config?.format).toEqual({ type: "json_schema", schema: CV_AI_SCHEMA });
    expect(buildParams(cfg, { kind: "CREATE", system: "S", messages: [] }).output_config?.format).toEqual({ type: "json_schema", schema: CV_CREATE_SCHEMA });
    const tuned = loadConfig({ ANTHROPIC_API_KEY: KEY, SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a", AI_EFFORT_REVIEW: "high", AI_FALLBACKS: "off" });
    const r = buildParams(tuned, { kind: "REVIEW", system: "S", messages: [] });
    expect(r.output_config?.effort).toBe("high");
    expect(r.fallbacks).toBeUndefined();
  });

  it("the system prompt is frozen per kind (cacheable): no ids, dates or personal data; the data goes in the user turn", () => {
    const a = systemPrompt("JOB_PREP", prep().instructions.rules);
    expect(systemPrompt("JOB_PREP", prep({ id: "other", cv: { ...cv, summary: "x" } }).instructions.rules)).toBe(a);
    expect(a).not.toMatch(/prep1|Acme|2026/);
    expect(userPayload("JOB_PREP", prep())).toContain("Acme");
    expect(userPayload("REVIEW", cvItem({ doc: { ...cv, links: ["https://x"] } }))).not.toContain("https://x");
  });

  it("every schema object is closed (structured outputs) and job prep asks for gaps", () => {
    const walk = (s: Record<string, unknown>): void => {
      if (s.type === "object") {
        expect(s.additionalProperties).toBe(false);
        expect(s.required).toEqual(Object.keys(s.properties as object));
        Object.values(s.properties as Record<string, Record<string, unknown>>).forEach(walk);
      }
      if (s.type === "array") walk(s.items as Record<string, unknown>);
    };
    [JOB_PREP_SCHEMA, TEXT_SCHEMA, CV_AI_SCHEMA, CV_CREATE_SCHEMA].forEach(walk);
    expect(Object.keys((JOB_PREP_SCHEMA.properties as Record<string, unknown>).gaps as object)).toContain("items");
  });

  it("refuses to start without the key, and never prints it", () => {
    expect(() => loadConfig({ SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(ConfigError);
    expect(() => loadConfig({ ANTHROPIC_API_KEY: "  ", SOJI_BASE_URL: "http://x", APP_AGENT_API_KEY: "a" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => loadConfig({ ANTHROPIC_API_KEY: KEY, APP_AGENT_API_KEY: "a" })).toThrow(/SOJI_BASE_URL/);
    expect(describeConfig(cfg)).not.toContain(KEY);
    expect(describeConfig(cfg)).not.toContain("agent");
  });
});
