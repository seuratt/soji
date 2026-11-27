import { PrismaClient as WorldClient } from "@/generated/prisma-world";

/**
 * Prisma client for the Worldwide Jobs database (prisma/world/schema.prisma). Server-only: the URL carries the password.
 * Without WORLD_DATABASE_URL the section is off (pages 404, crawls skip it), so a deploy before the variable exists is safe.
 */
export const worldEnabled = (env: NodeJS.ProcessEnv = process.env) => Boolean(env.WORLD_DATABASE_URL);

function worldUrl(raw = process.env.WORLD_DATABASE_URL) {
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
