import { notifyIndexNow } from "@/lib/indexnow";
import { TECH_LIST_INDEXED } from "@/lib/tech-jobs/copy";
import { WORLD_LIST_INDEXED } from "@/lib/world/copy";

/**
 * Pages whose content changed in an SEO wave (SEO-32). The first production start after a deploy tells IndexNow (Bing, Yandex…)
 * about them once per wave; an AppSetting marker remembers each wave so later restarts do not ping again. Waves are only added.
 * Job pages keep their own pings on publish; the Google Indexing API task stays for AI job pages only.
 */
export const DEPLOY_WAVES: { id: string; groups: { paths: string[]; locales?: readonly string[] }[] }[] = [
  {
    // D1: new titles/H1/meta on the homepage and /jobs, "Updated" lines, and the renamed Tech & Startups / Worldwide lists.
    id: "seo-d1",
    groups: [
      { paths: ["", "jobs", "pay-index"] },
      { paths: ["jobs/tech-startups"], locales: TECH_LIST_INDEXED },
      { paths: ["jobs/worldwide"], locales: WORLD_LIST_INDEXED },
    ],
  },
];

const marker = (id: string) => `indexnow:wave:${id}`;

/** The live site's database names start with this Hostinger account prefix; local and rehearsal databases never do. */
const LIVE_DB_PREFIX = "u226701972_";

/**
 * Wave pings run only on the live host: a production build AND the production site database. A local standalone smoke test
 * (NODE_ENV=production against a rehearsal DB) must never tell IndexNow about production URLs (QA D1 F-8).
 */
export function isLiveHost(env: { NODE_ENV?: string; DATABASE_URL?: string } = process.env): boolean {
  if (env.NODE_ENV !== "production") return false;
  try {
    return decodeURIComponent(new URL(env.DATABASE_URL ?? "").pathname.replace(/^\//, "")).startsWith(LIVE_DB_PREFIX);
  } catch {
    return false;
  }
}

/** Pings IndexNow for every wave not pinged yet. Never throws; only on the live host (isLiveHost). */
export async function pingDeployWaves(): Promise<string[]> {
  if (!isLiveHost()) return [];
  const { prisma } = await import("@/lib/prisma");
  const done: string[] = [];
  for (const wave of DEPLOY_WAVES) {
    try {
      if (await prisma.appSetting.findUnique({ where: { key: marker(wave.id) } })) continue;
      for (const g of wave.groups) await notifyIndexNow(g.paths, g.locales);
      await prisma.appSetting.create({ data: { key: marker(wave.id), value: new Date().toISOString() } });
      done.push(wave.id);
    } catch (e) {
      console.error("[indexnow] wave ping failed", wave.id, e instanceof Error ? e.message.slice(0, 160) : "error");
    }
  }
  return done;
}
