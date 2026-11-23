import { createHmac, timingSafeEqual } from "node:crypto";
import { trustedClientIp } from "@/lib/client-ip";

/** Bearer key for the analysis runner. Separate from the publish key; the runner can reach nothing else. */
export const isAuthorizedCvAgent = (req: Request) => authorized(req, process.env.CV_AGENT_API_KEY, process.env.CV_AGENT_ALLOWED_IPS);

/** Bearer key for the role scout, which reads the open web: a different key from the analyst's, and it can only hand in role addresses. */
export const isAuthorizedCvScout = (req: Request) => authorized(req, process.env.CV_SCOUT_API_KEY, process.env.CV_SCOUT_ALLOWED_IPS);

/**
 * Key of the SOJI App runners (weekly Market Match, CV AI): APP_AGENT_API_KEY, or — when it is not set on the host — a key
 * derived from CRON_SECRET (HMAC-SHA256 with a fixed label), so the runners can be enabled without rewriting the host's
 * environment. The derived key reaches only the runner routes (claim/result), never the cron or admin ones.
 */
export function appAgentKey(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.APP_AGENT_API_KEY) return env.APP_AGENT_API_KEY;
  if (!env.CRON_SECRET || env.CRON_SECRET.length < 24) return undefined;
  return createHmac("sha256", env.CRON_SECRET).update("soji-app-agent-v1").digest("hex");
}

/** Bearer key for the SOJI App weekly Market Match runner (APP-202): its own key, it can only claim and return weekly matches. */
export const isAuthorizedAppAgent = (req: Request) => authorized(req, appAgentKey(), process.env.APP_AGENT_ALLOWED_IPS);

function authorized(req: Request, expected: string | undefined, allowedIps: string | undefined): boolean {
  if (!expected || expected.length < 24) return false;
  const header = req.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  if (!timingSafeEqual(a, b)) return false;
  const allow = (allowedIps ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allow.length) {
    const ip = trustedClientIp(req.headers);
    if (!allow.includes(ip)) return false;
  }
  return true;
}
