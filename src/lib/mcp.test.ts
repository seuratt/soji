import { describe, expect, it } from "vitest";
import { createMcpHandler, searchItems, type McpDeps, type PayIndexData } from "./mcp";
import { createRateLimiter } from "./rate-limit";
import type { FeedItem } from "./feed";

const job = (o: Partial<FeedItem> & { id: string }): FeedItem => ({
  url: `https://hiring.sojistudio.com/jobs/${o.id}`,
  markdownUrl: `https://hiring.sojistudio.com/feed/jobs/${o.id}.md`,
  title: o.id,
  summary: "Short summary from the platform.",
  platform: "Mercor",
  platformUrl: "https://hiring.sojistudio.com/jobs/company/mercor",
  remote: true,
  location: "Worldwide",
  worldwide: true,
  eligibleCountries: [],
  contractType: "contract",
  pay: { min: 50, max: 80, currency: "USD", period: "hour" },
  fields: ["Law"],
  languagesRequired: [],
  postedAt: "2026-11-01T00:00:00.000Z",
  lastVerifiedAt: null,
  validThrough: null,
  ...o,
});
const ITEMS = [
  job({ id: "legal-reviewer", title: "Legal Reviewer", fields: ["Law"], pay: { min: 60, max: 90, currency: "USD", period: "hour" } }),
  job({ id: "medical-expert", title: "Medical Expert", platform: "Micro1", fields: ["Medicine"], worldwide: false, eligibleCountries: ["Portugal", "Spain"], pay: { min: 100, max: 150, currency: "USD", period: "hour" } }),
  job({ id: "no-pay-annotator", title: "Annotator", fields: ["Languages"], pay: null }),
  ...Array.from({ length: 30 }, (_, i) => job({ id: `bulk-${i}`, title: `Bulk ${i}` })),
];
const PAY: PayIndexData = {
  updatedAt: "2026-11-05T00:00:00.000Z",
  method: "m",
  overall: { roles: 40, medianPerHour: 55, typicalRangePerHour: [40, 70], top10PercentPerHour: 120, lowestPerHour: 15, highestPerHour: 350 },
  byField: [{ field: "Law", slug: "law", roles: 9, medianPerHour: 80, typicalRangePerHour: [60, 100], top10PercentPerHour: 150, lowestPerHour: 40, highestPerHour: 200 }],
  byPlatform: [{ platform: "Mercor", roles: 30, medianPerHour: 50, typicalRangePerHour: [35, 70], top10PercentPerHour: 110, lowestPerHour: 15, highestPerHour: 350 }],
};
const calls: string[] = [];
const deps: McpDeps = { getItems: async () => ITEMS, getPayIndex: async () => PAY, countCall: () => void calls.push("count") };

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://hiring.sojistudio.com/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: "2.0", id, method, params });
const call = (name: string, args: unknown) => rpc("tools/call", { name, arguments: args });

async function run(handler: ReturnType<typeof createMcpHandler>, body: unknown) {
  const res = await handler(post(body));
  return { res, json: (await res.json()) as { result?: { tools?: { name: string; annotations?: { readOnlyHint?: boolean } }[]; content?: { text: string }[]; isError?: boolean }; error?: { message: string } } };
}
const payload = (r: { json: { result?: { content?: { text: string }[] } } }) => JSON.parse(r.json.result!.content![0].text);

describe("MCP tools over HTTP", () => {
  const handler = createMcpHandler(deps, { limiter: createRateLimiter({ limit: 1000, windowMs: 60_000 }) });

  it("lists four read-only tools", async () => {
    const { json } = await run(handler, rpc("tools/list"));
    expect(json.result!.tools!.map((t) => t.name).sort()).toEqual(["get_job", "list_filters", "pay_stats", "search_jobs"]);
    expect(json.result!.tools!.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
  });

  it("searches with filters, caps the result at 20 and never returns long text", async () => {
    const r = await run(handler, call("search_jobs", { limit: 20 }));
    const p = payload(r);
    expect(p.returned).toBe(20);
    expect(p.matching).toBe(ITEMS.length);
    expect(JSON.stringify(p)).not.toContain("Short summary");
    const medical = payload(await run(handler, call("search_jobs", { field: "medicine", country: "Portugal" })));
    expect(medical.roles.map((x: { id: string }) => x.id)).toEqual(["medical-expert"]);
    const nope = payload(await run(handler, call("search_jobs", { country: "Japan", field: "medicine" })));
    expect(nope.matching).toBe(0);
    const paid = payload(await run(handler, call("search_jobs", { min_pay: 100, sort: "pay" })));
    expect(paid.roles.map((x: { id: string }) => x.id)).toEqual(["medical-expert"]);
  });

  it("rejects out-of-range or oversized arguments", async () => {
    const big = await run(handler, call("search_jobs", { limit: 500 }));
    expect(big.json.result?.isError || big.json.error).toBeTruthy();
    const long = await run(handler, call("search_jobs", { query: "x".repeat(101) }));
    expect(long.json.result?.isError || long.json.error).toBeTruthy();
  });

  it("gets one role by id, and says so when it is gone", async () => {
    const ok = payload(await run(handler, call("get_job", { id: "legal-reviewer" })));
    expect(ok.role.summary).toBe("Short summary from the platform.");
    expect(ok.role.url).toContain("/jobs/legal-reviewer");
    const gone = await run(handler, call("get_job", { id: "closed-role" }));
    expect(gone.json.result?.isError).toBe(true);
    const bad = await run(handler, call("get_job", { id: "../../etc/passwd" }));
    expect(bad.json.result?.isError || bad.json.error).toBeTruthy();
  });

  it("returns pay statistics, filtered, with the license", async () => {
    const all = payload(await run(handler, call("pay_stats", {})));
    expect(all.overall.medianPerHour).toBe(55);
    expect(all.license).toMatch(/CC BY 4.0/);
    const none = payload(await run(handler, call("pay_stats", { field: "medicine" })));
    expect(none.byField).toEqual([]);
  });

  it("lists filters with counts", async () => {
    const f = payload(await run(handler, call("list_filters", {})));
    expect(f.openRoles).toBe(ITEMS.length);
    expect(f.platforms[0]).toEqual({ name: "Mercor", roles: ITEMS.length - 1 });
    expect(f.worldwideRoles).toBe(ITEMS.length - 1);
  });

  it("counts tool calls only", async () => {
    calls.length = 0;
    await run(handler, rpc("tools/list"));
    expect(calls).toHaveLength(0);
    await run(handler, call("list_filters", {}));
    expect(calls).toHaveLength(1);
  });
});

describe("MCP endpoint limits", () => {
  it("answers CORS preflight, refuses GET/DELETE, bad JSON and big bodies", async () => {
    const h = createMcpHandler(deps, { limiter: createRateLimiter({ limit: 1000, windowMs: 60_000 }) });
    const pre = await h(new Request("https://x/mcp", { method: "OPTIONS" }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe("*");
    expect((await h(new Request("https://x/mcp", { method: "GET" }))).status).toBe(405);
    expect((await h(new Request("https://x/mcp", { method: "DELETE" }))).status).toBe(405);
    expect((await h(post("{not json"))).status).toBe(400);
    expect((await h(post(`{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"pad":"${"a".repeat(20_000)}"}}`))).status).toBe(413);
  });

  it("rate limits a caller and tells it when to retry; other callers are unaffected", async () => {
    const h = createMcpHandler(deps, { limiter: createRateLimiter({ limit: 3, windowMs: 60_000 }) });
    const as = (ip: string) => h(post(rpc("tools/list"), { "x-forwarded-for": ip }));
    for (let i = 0; i < 3; i++) expect((await as("203.0.113.9")).status).toBe(200);
    const blocked = await as("203.0.113.9");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await as("198.51.100.7")).status).toBe(200);
  });
});

describe("rate limiter", () => {
  it("forgets requests after the window and enforces a global cap", () => {
    let t = 0;
    const l = createRateLimiter({ limit: 2, windowMs: 1000, globalLimit: 3, now: () => t });
    expect(l.check("a").ok).toBe(true);
    expect(l.check("a").ok).toBe(true);
    expect(l.check("a").ok).toBe(false);
    expect(l.check("b").ok).toBe(true);
    expect(l.check("c").ok).toBe(false); // global cap of 3 reached
    t = 1500;
    expect(l.check("a").ok).toBe(true);
  });
  it("does not grow without bound under many distinct callers", () => {
    const l = createRateLimiter({ limit: 5, windowMs: 60_000, maxKeys: 50 });
    for (let i = 0; i < 500; i++) l.check(`ip-${i}`);
    expect(l.check("ip-new").ok).toBe(true);
  });
});

describe("searchItems", () => {
  it("matches without accents or case", () => {
    const items = [job({ id: "a", title: "Médico Revisor", fields: ["Medicine"] })];
    expect(searchItems(items, { query: "medico" }).total).toBe(1);
  });
});
