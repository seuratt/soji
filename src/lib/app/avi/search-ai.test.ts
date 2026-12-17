import { describe, expect, it } from "vitest";
import { callAviSearch, usageOf } from "./search-ai";
import type { SearchClient } from "./search-ai";

const input = { profile: { profession: "Product designer", titles: ["Product Designer"], level: "mid", skills: ["Figma"], countries: ["PT"], modes: ["REMOTE"], languages: ["pt"] }, country: "PT", uiLanguage: "pt", seen: [] };
const usage = (searches: number) => ({ input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, server_tool_use: { web_search_requests: searches } });

/** A fake client: no request ever leaves the machine (Pedro: never test with the Anthropic API). */
function fake(responses: unknown[]) {
  const sent: Record<string, unknown>[] = [];
  const client = { beta: { messages: { parse: async (body: Record<string, unknown>) => (sent.push({ ...body, messages: [...(body.messages as unknown[])] }), responses.shift()) } } } as unknown as SearchClient;
  return { client, sent };
}

describe("callAviSearch", () => {
  it("sends web_search with LinkedIn/Indeed blocked, resumes a paused turn, records the searches", async () => {
    const { client, sent } = fake([
      { model: "claude-sonnet-5-5", stop_reason: "pause_turn", content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "x" } }], usage: usage(3), parsed_output: null },
      { model: "claude-sonnet-5-5", stop_reason: "end_turn", content: [], usage: usage(2), parsed_output: { candidates: [{ url: "https://a.test/job/1", title: "Product Designer", company: "A", why: "Encaixa" }] } },
    ]);
    const r = await callAviSearch(input, { client });
    expect(r.ok && r.candidates).toHaveLength(1);
    expect(r.calls.map((c) => c.webSearches)).toEqual([3, 2]);
    const tool = (sent[0].tools as Record<string, unknown>[])[0];
    expect(tool).toMatchObject({ type: "web_search_20260318", name: "web_search", max_uses: 6, blocked_domains: ["linkedin.com", "indeed.com", "glassdoor.com"], user_location: { type: "approximate", country: "PT" } });
    expect((sent[1].messages as unknown[]).length).toBe(2);
  });
  it("a refusal is not retried", async () => {
    const { client } = fake([{ model: "m", stop_reason: "refusal", stop_details: { category: "cyber" }, content: [], usage: usage(0), parsed_output: null }]);
    expect(await callAviSearch(input, { client })).toMatchObject({ ok: false, retry: false, error: "refusal:cyber" });
  });
  it("usageOf carries the web searches", () => {
    expect(usageOf({ model: "m", usage: usage(4) }, 1, 0, "ok")).toMatchObject({ webSearches: 4, inputTokens: 1000 });
  });
});
