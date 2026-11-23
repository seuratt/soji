import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import type { FeedItem } from "./feed";
import { clientKey, createRateLimiter } from "./rate-limit";

/** What the tools read. In production these are the same sources as the public feeds; tests pass fakes. */
export type McpDeps = {
  getItems(lang: string): Promise<FeedItem[]>;
  getPayIndex(): Promise<PayIndexData>;
  countCall?(request: Request): void;
};

export type PayStatData = { roles: number; medianPerHour: number; typicalRangePerHour: [number, number]; top10PercentPerHour: number; lowestPerHour: number; highestPerHour: number };
export type PayIndexData = {
  updatedAt: string;
  method: string;
  overall: PayStatData | null;
  byField: ({ field: string; slug: string } & PayStatData)[];
  byPlatform: ({ platform: string } & PayStatData)[];
};

const LANGS = ["en", "pt", "es", "fr", "de", "it", "hi"] as const;
const lang = z.enum(LANGS).default("en").describe("Language of titles and summaries");
const LICENSE = "CC BY 4.0: credit SOJI (hiring.sojistudio.com) and link to each role's url.";
const text = (payload: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(payload) }] });
const fail = (message: string) => ({ isError: true, content: [{ type: "text" as const, text: message }] });
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();

/** A role as the tools return it: facts and links, no long text. */
export function compact(j: FeedItem) {
  return {
    id: j.id,
    url: j.url,
    title: j.title,
    platform: j.platform,
    remote: j.remote,
    location: j.location,
    worldwide: j.worldwide,
    eligibleCountries: j.eligibleCountries,
    contractType: j.contractType,
    pay: j.pay,
    fields: j.fields,
    languagesRequired: j.languagesRequired,
    postedAt: j.postedAt,
    lastVerifiedAt: j.lastVerifiedAt,
  };
}

export type SearchArgs = { query?: string; field?: string; platform?: string; country?: string; min_pay?: number; remote_only?: boolean; sort?: "newest" | "pay"; limit?: number };

export function searchItems(items: FeedItem[], a: SearchArgs) {
  const q = a.query ? norm(a.query) : "";
  const field = a.field ? norm(a.field) : "";
  const platform = a.platform ? norm(a.platform) : "";
  const country = a.country ? norm(a.country) : "";
  let out = items.filter((j) => {
    if (q && !norm(`${j.title} ${j.platform} ${j.fields.join(" ")}`).includes(q)) return false;
    if (field && !j.fields.some((f) => norm(f).includes(field))) return false;
    if (platform && !norm(j.platform).includes(platform)) return false;
    if (country && !(j.worldwide || j.eligibleCountries.some((c) => norm(c).includes(country)))) return false;
    if (a.min_pay && !((j.pay?.max ?? 0) >= a.min_pay)) return false;
    if (a.remote_only && !j.remote) return false;
    return true;
  });
  if (a.sort === "pay") out = [...out].sort((x, y) => (y.pay?.max ?? 0) - (x.pay?.max ?? 0));
  const total = out.length;
  return { total, roles: out.slice(0, Math.min(Math.max(a.limit ?? 10, 1), 20)).map(compact) };
}

export function createMcpServer(deps: McpDeps) {
  const server = new McpServer(
    { name: "soji-open-jobs", version: "1.0.0" },
    {
      instructions:
        "Read-only access to the open remote and AI-training roles listed by SOJI (hiring.sojistudio.com). Pay is per hour, as each listing shows it (USD unless a currency is given) and can change: confirm it on the role's page before applying. When you cite a role, link to its url. Data is CC BY 4.0: credit SOJI. The tools contain no personal data.",
    },
  );
  const ro = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  server.registerTool(
    "search_jobs",
    {
      title: "Search open roles",
      description: "Find open remote and AI-training roles. All filters are optional and combine. Returns up to 20 roles with pay, eligibility, fields and a link to each role's page.",
      inputSchema: {
        query: z.string().max(100).optional().describe("Words in the title, platform or field"),
        field: z.string().max(60).optional().describe("Field, for example Medicine, Law, Finance (see list_filters)"),
        platform: z.string().max(60).optional().describe("Platform name, for example Mercor or Micro1"),
        country: z.string().max(60).optional().describe("Country where the applicant lives, in English; worldwide roles always match"),
        min_pay: z.number().min(0).max(1000).optional().describe("Minimum hourly pay (top of the listed range), in the listing's currency"),
        remote_only: z.boolean().optional().describe("Only fully remote roles"),
        sort: z.enum(["newest", "pay"]).optional().describe("newest (default) or highest pay first"),
        limit: z.number().int().min(1).max(20).optional().describe("How many roles to return (default 10)"),
        lang,
      },
      annotations: { title: "Search open roles", ...ro },
    },
    async (a) => {
      const items = await deps.getItems(a.lang);
      const r = searchItems(items, a);
      return text({ matching: r.total, returned: r.roles.length, license: LICENSE, roles: r.roles });
    },
  );

  server.registerTool(
    "get_job",
    {
      title: "Get one role",
      description: "Details of one open role by id (the slug in its URL), including a short summary and the link to its page. Full text is at the markdownUrl.",
      inputSchema: { id: z.string().regex(/^[a-z0-9-]{1,160}$/).describe("Role id (slug) from search_jobs"), lang },
      annotations: { title: "Get one role", ...ro },
    },
    async (a) => {
      const j = (await deps.getItems(a.lang)).find((x) => x.id === a.id);
      if (!j) return fail("No open role with that id. It may have closed; use search_jobs to find current roles.");
      return text({ license: LICENSE, role: { ...compact(j), summary: j.summary, markdownUrl: j.markdownUrl } });
    },
  );

  server.registerTool(
    "pay_stats",
    {
      title: "Pay statistics",
      description: "Hourly pay statistics (USD) from the SOJI pay index: median, typical range and sample size, overall and by field or platform. Groups with fewer than 5 roles are not shown.",
      inputSchema: {
        field: z.string().max(60).optional().describe("Only this field"),
        platform: z.string().max(60).optional().describe("Only this platform"),
      },
      annotations: { title: "Pay statistics", ...ro },
    },
    async (a) => {
      const p = await deps.getPayIndex();
      const f = a.field ? norm(a.field) : "";
      const pl = a.platform ? norm(a.platform) : "";
      return text({
        license: LICENSE,
        source: "https://hiring.sojistudio.com/pay-index",
        updatedAt: p.updatedAt,
        method: p.method,
        overall: p.overall,
        byField: p.byField.filter((x) => !f || norm(x.field).includes(f) || x.slug === f),
        byPlatform: p.byPlatform.filter((x) => !pl || norm(x.platform).includes(pl)),
      });
    },
  );

  server.registerTool(
    "list_filters",
    {
      title: "List fields, platforms and countries",
      description: "The fields, platforms and eligible countries that open roles currently use, with how many roles each has. Use these values in search_jobs.",
      inputSchema: {},
      annotations: { title: "List filters", ...ro },
    },
    async () => {
      const items = await deps.getItems("en");
      const count = (xs: string[]) => {
        const m = new Map<string, number>();
        for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
        return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, roles]) => ({ name, roles }));
      };
      return text({
        license: LICENSE,
        openRoles: items.length,
        worldwideRoles: items.filter((j) => j.worldwide).length,
        fields: count(items.flatMap((j) => j.fields)),
        platforms: count(items.map((j) => j.platform)),
        countries: count(items.flatMap((j) => j.eligibleCountries)).slice(0, 60),
        languages: LANGS,
      });
    },
  );

  return server;
}

// ---- HTTP wrapper -----------------------------------------------------------------------------------------------------------------

export const MCP_MAX_BODY = 16 * 1024;
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id, authorization",
  "access-control-expose-headers": "mcp-session-id",
};
const rpcError = (status: number, code: number, message: string, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
    status,
    headers: { "content-type": "application/json", ...CORS, ...extra },
  });

/** Reads at most MCP_MAX_BODY bytes of a request body; null when it is larger. */
async function readCapped(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (declared > MCP_MAX_BODY) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MCP_MAX_BODY) {
      void reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

const isToolCall = (m: unknown) => !!m && typeof m === "object" && (m as { method?: unknown }).method === "tools/call";

/** Stateless Streamable HTTP endpoint: POST only, JSON responses, size and rate limits, and one count per tool call. */
export function createMcpHandler(deps: McpDeps, opts: { limiter?: ReturnType<typeof createRateLimiter> } = {}) {
  const limiter = opts.limiter ?? createRateLimiter({ limit: 60, windowMs: 60_000, globalLimit: 1200 });
  return async function handle(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return rpcError(405, -32000, "Method not allowed. Send MCP messages with POST.", { allow: "POST, OPTIONS" });

    const gate = limiter.check(clientKey(request.headers));
    if (!gate.ok) return rpcError(429, -32000, "Too many requests. Slow down and retry later.", { "retry-after": String(gate.retryAfterSec) });

    const raw = await readCapped(request);
    if (raw === null) return rpcError(413, -32000, "Request too large.");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return rpcError(400, -32700, "Parse error.");
    }
    if (Array.isArray(parsed) ? parsed.some(isToolCall) : isToolCall(parsed)) deps.countCall?.(request);

    const server = createMcpServer(deps);
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await server.connect(transport);
    try {
      const res = await transport.handleRequest(new Request(request.url, { method: "POST", headers: request.headers, body: raw }), { parsedBody: parsed });
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
      return new Response(res.body, { status: res.status, headers });
    } finally {
      void transport.close();
      void server.close();
    }
  };
}
