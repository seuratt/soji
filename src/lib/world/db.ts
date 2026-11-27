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

const g0 = globalThis as unknown as { worldDownUntil?: number };
/** A page that could not reach the world database turns the section off for 5 minutes (menu link hidden, pages 404). */
export const markWorldDown = () => { g0.worldDownUntil = Date.now() + 300_000; };

export const worldEnabled = (env: NodeJS.ProcessEnv = process.env) =>
  Boolean(cleanWorldUrl(env.WORLD_DATABASE_URL)) && !(g0.worldDownUntil && Date.now() < g0.worldDownUntil);

function worldUrl(raw = cleanWorldUrl(process.env.WORLD_DATABASE_URL)) {
  if (!raw || /[?&]connection_limit=/.test(raw)) return raw;
  return `${raw}${raw.includes("?") ? "&" : "?"}connection_limit=4&pool_timeout=20`;
}

const g = globalThis as unknown as { worldDb?: WorldClient };

export function wdb(): WorldClient {
  if (g.worldDb) return g.worldDb;
  const url = worldUrl();
  if (!url) throw new Error("WORLD_DATABASE_URL is not set");
  g.worldDb = new WorldClient({ datasourceUrl: url });
  return g.worldDb;
}
