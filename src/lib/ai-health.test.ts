import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

/** 2026-12-01: one slow answer at 06:00 raised "llms.txt unreachable"; a single failure is now tried again once. */
describe("checkAiLayer", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  const ok = (path: string) =>
    path.endsWith(".json")
      ? new Response(JSON.stringify({ generatedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), count: 5 }))
      : new Response("x".repeat(600));

  it("passes when the first try times out and the retry answers", async () => {
    vi.useFakeTimers();
    let llmsCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.endsWith("/llms.txt") && ++llmsCalls === 1) throw new Error("The operation was aborted due to timeout");
      return ok(url);
    }));
    const { checkAiLayer } = await import("./ai-health");
    const p = checkAiLayer();
    await vi.advanceTimersByTimeAsync(6_000);
    const r = await p;
    expect(llmsCalls).toBe(2);
    expect(r.ok).toBe(true);
  });

  it("still reports a file that fails twice", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/llms.txt") ? new Response("down", { status: 503 }) : ok(url))));
    const { checkAiLayer } = await import("./ai-health");
    const p = checkAiLayer();
    await vi.advanceTimersByTimeAsync(6_000);
    const r = await p;
    expect(r.problems).toEqual(["/llms.txt answered 503"]);
  });
});
