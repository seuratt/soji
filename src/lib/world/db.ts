import { createHmac } from "node:crypto";
import { PrismaClient as WorldClient } from "@/generated/prisma-world";

/**
 * Prisma client for the Worldwide Jobs database (prisma/world/schema.prisma). Server-only: the URL carries the password.
 * Without WORLD_DATABASE_URL the section is off (pages 404, crawls skip it), so a deploy before the variable exists is safe.
 */
/**
 * The variable as pasted in hPanel, cleaned of the usual slips (2026-11-27: the first value did not start with mysql://):
 * surrounding spaces or quotes, or the whole "WORLD_DATABASE_URL=..." line pasted as the value. Anything else that is not a
 * mysql:// URL leaves the section off instead of breaking its pages.
 */
export function cleanWorldUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim().replace(/^WORLD_DATABASE_URL\s*=\s*/, "").trim().replace(/^["']|["']$/g, "").trim();
  return /^mysql:\/\/\S+$/.test(v) ? v : undefined;
}

/**
 * Production fallback (2026-11-28: the hPanel value could not be fixed by hand): the world database user's password is derived
 * from CRON_SECRET, which the server already has, so the connection needs no copy-paste. Used only when WORLD_DATABASE_URL is
 * present but not a mysql:// URL. The database accepts connections from the server only (no remote access).
 */
export const WORLD_DB = { user: "u226701972_soji_world", name: "u226701972_soji_world", host: "127.0.0.1", port: 3306 } as const;
export const derivedWorldPassword = (cronSecret: string) => createHmac("sha256", cronSecret).update("soji-world-db-v1").digest("base64url");
export function resolveWorldUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const direct = cleanWorldUrl(env.WORLD_DATABASE_URL);
  if (direct) return direct;
  if (env.WORLD_DATABASE_URL === undefined || !env.CRON_SECRET) return undefined;
  return `mysql://${WORLD_DB.user}:${encodeURIComponent(derivedWorldPassword(env.CRON_SECRET))}@${WORLD_DB.host}:${WORLD_DB.port}/${WORLD_DB.name}`;
}

const g0 = globalThis as unknown as { worldDownUntil?: number };
/** True for errors that mean the world database cannot be reached at all (not a slow query or a busy pool). */
export function worldUnreachable(e: unknown): boolean {
  const code = (e as { code?: unknown; errorCode?: unknown } | null)?.code ?? (e as { errorCode?: unknown } | null)?.errorCode;
  if (code === "P1001" || code === "P1002" || code === "P1017") return true;
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return /Can't reach database server|ECONNREFUSED|ENOTFOUND|EHOSTUNREACH/i.test(msg);
}

/**
 * A page that could not reach the world database turns the section off for 5 minutes (menu link hidden, pages 404). Only
 * for an unreachable database: a slow query or a busy pool (one crawler's filter) used to switch off the whole section
 * (2026-12-01), so those now fail that one request only. Without an error it marks down unconditionally.
 */
export const markWorldDown = (e?: unknown) => {
  if (e !== undefined && !worldUnreachable(e)) return false;
  g0.worldDownUntil = Date.now() + 300_000;
  return true;
};

export const worldEnabled = (env: NodeJS.ProcessEnv = process.env) =>
  Boolean(resolveWorldUrl(env)) && !(g0.worldDownUntil && Date.now() < g0.worldDownUntil);

/**
 * Pool settings for the site's world client. A page that waits for the world store must give up fast: waiting 20 s for one of
 * 4 pool connections let slow filter pages pile up until the app held every connection Hostinger gives it and even static
 * files stopped answering (2026-12-05). pool_timeout and connect_timeout are always forced; connection_limit keeps the value in
 * WORLD_DATABASE_URL when there is one.
 */
export const WORLD_POOL = { connection_limit: "4", pool_timeout: "2", connect_timeout: "3" } as const;
export function worldUrl(raw = resolveWorldUrl()) {
  if (!raw) return raw;
  const [base, query = ""] = raw.split("?", 2);
  const params = new URLSearchParams(query);
  if (!params.has("connection_limit")) params.set("connection_limit", WORLD_POOL.connection_limit);
  params.set("pool_timeout", WORLD_POOL.pool_timeout);
  params.set("connect_timeout", WORLD_POOL.connect_timeout);
  return `${base}?${params.toString()}`;
}

const g = globalThis as unknown as { worldDb?: WorldClient };

export function wdb(): WorldClient {
  if (g.worldDb) return g.worldDb;
  const url = worldUrl();
  if (!url) throw new Error("WORLD_DATABASE_URL is not set");
  g.worldDb = new WorldClient({ datasourceUrl: url });
  return g.worldDb;
}

/**
 * Rows of one source by their external id (`${source}:…`, as USAJOBS and Workable build them; unique index): a range on it, so a
 * count or close of one source reads only its rows instead of scanning every role (2026-12-17: `source` has no index; at
 * ~9.7M rows the plain `where source` count hit the site user's 2 s statement limit on every call, and the slice that follows
 * never ran since 2026-12-01). A prefix LIKE reads the externalId index as a range (a `gte`/`lt` pair does not: in the
 * unicode_ci collation `;` sorts before `:`).
 */
export const sourceIdRange = (source: string) => ({ externalId: { startsWith: `${source}:` }, source });
