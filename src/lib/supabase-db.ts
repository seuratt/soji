import { PrismaClient as SupabaseClient } from "@/generated/prisma-supabase";

/**
 * Prisma client for the Supabase Postgres database (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 DEC-19, task B3):
 * SOJI App + Academy + founder list. The site keeps using `prisma` (MySQL). Server-only: the URL carries the DB password.
 *
 * SUPABASE_DB_URL: the Supavisor pooler in SESSION mode (port 5432). The app is one long-running Node process with a small pool,
 * which is what session mode is for; measured 2026-11-19 from Lisbon: SELECT 1 took 72 ms in session mode against 360 ms in
 * transaction mode (6543 + pgbouncer=true, Prisma then needs extra round trips). If a transaction-mode URL (6543) is given,
 * `pgbouncer=true` is added, because Prisma's prepared statements do not survive a transaction pooler.
 * Migrations use SUPABASE_DB_DIRECT_URL through directUrl. Created lazily: nothing connects while APP_DB is "mysql".
 */
export function supabaseDbUrl(raw = process.env.SUPABASE_DB_URL): string | undefined {
  if (!raw) return undefined;
  const params: string[] = [];
  if (/:6543\//.test(raw) && !/[?&]pgbouncer=/.test(raw)) params.push("pgbouncer=true");
  if (!/[?&]connection_limit=/.test(raw)) params.push("connection_limit=5");
  if (!/[?&]pool_timeout=/.test(raw)) params.push("pool_timeout=20");
  if (!params.length) return raw;
  return `${raw}${raw.includes("?") ? "&" : "?"}${params.join("&")}`;
}

const g = globalThis as unknown as { supabaseDb?: SupabaseClient };

export function sdb(): SupabaseClient {
  if (g.supabaseDb) return g.supabaseDb;
  const url = supabaseDbUrl();
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  g.supabaseDb = new SupabaseClient({ datasourceUrl: url });
  return g.supabaseDb;
}

/** Which database holds the SOJI App + Academy data right now (spec D4/D19). Anything but "supabase" means MySQL. */
export const appDbTarget = (env: NodeJS.ProcessEnv = process.env) => (env.APP_DB === "supabase" ? "supabase" : "mysql");
