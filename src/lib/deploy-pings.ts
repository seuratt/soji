import { isLiveHost, notifyIndexNow } from "@/lib/indexnow";
import { TECH_LIST_INDEXED } from "@/lib/tech-jobs/copy";
import { WORLD_LIST_INDEXED } from "@/lib/world/copy";
import { GLOSSARY } from "@/lib/glossary";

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
  {
    // D5: the glossary (index + 12 terms, every language) and the Pay Index, which now links the country pay pages. Country pages
    // are not listed here because their indexing depends on live data; reports are pinged by the cron when an edition is written.
    id: "seo-d5",
    groups: [{ paths: ["glossary", ...GLOSSARY.map((t) => `glossary/${t.slug}`), "pay-index"] }],
  },
];

const marker = (id: string) => `indexnow:wave:${id}`;

// The live-host gate lives in indexnow.ts so every ping (waves, publish, crons) passes it; re-exported for existing callers.
export { isLiveHost } from "@/lib/indexnow";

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
