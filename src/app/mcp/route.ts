import { createMcpHandler } from "@/lib/mcp";
import { realMcpDeps } from "@/lib/mcp-data";

export const dynamic = "force-dynamic";

/**
 * Public MCP server (Streamable HTTP, stateless, read-only, no key). Tools: search_jobs, get_job, pay_stats, list_filters.
 * Limits: 60 requests a minute per caller and 1,200 overall; bodies up to 16 KB. Documented at /open-data.
 */
const handler = createMcpHandler(realMcpDeps);

export const POST = handler;
export const GET = handler;
export const DELETE = handler;
export const OPTIONS = handler;
