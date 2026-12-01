import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";

/**
 * Health check of the files AI assistants read (llms.txt, llms-full.txt, the job and Pay Index feeds). They are built live from the
 * database, so the failure to watch for is an endpoint that errors, comes back empty or reports a stale date. Result kept in AppSetting.
 */
export type AiHealth = { at: string; ok: boolean; problems: string[] };
const KEY = "ai-layer-health";
const EVERY_MS = 6 * 3_600_000;
const MAX_AGE_MS = 36 * 3_600_000;

async function fetchOnce(path: string) {
  const res = await fetch(`${SITE_URL}${path}`, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "soji-health-check" } });
  return { status: res.status, body: await res.text() };
}

/**
 * One retry after 5 s: a single slow answer (a busy minute on the server) is not a broken file. Retries stop once the
 * check has used 45 s, so a real outage cannot push the cron route past Hostinger's 100 s.
 */
async function get(path: string, startedAt: number) {
  try {
    const r = await fetchOnce(path);
    if (r.status < 500) return r;
    if (Date.now() - startedAt > 45_000) return r;
  } catch (e) {
    if (Date.now() - startedAt > 45_000) throw e;
  }
  await new Promise((r) => setTimeout(r, 5_000));
  return fetchOnce(path);
}

export async function checkAiLayer(): Promise<AiHealth> {
  const problems: string[] = [];
  const startedAt = Date.now();
  for (const path of ["/llms.txt", "/llms-full.txt"]) {
    try {
      const r = await get(path, startedAt);
      if (r.status !== 200) problems.push(`${path} answered ${r.status}`);
      else if (r.body.length < 500) problems.push(`${path} is almost empty (${r.body.length} characters)`);
    } catch (e) {
      problems.push(`${path} unreachable: ${(e as Error).message}`);
    }
  }
  for (const [path, field] of [["/feed/jobs.json", "generatedAt"], ["/feed/pay-index.json", "updatedAt"]] as const) {
    try {
      const r = await get(path, startedAt);
      if (r.status !== 200) {
        problems.push(`${path} answered ${r.status}`);
        continue;
      }
      const data = JSON.parse(r.body) as Record<string, unknown>;
      const date = new Date(String(data[field] ?? ""));
      if (Number.isNaN(date.getTime())) problems.push(`${path} has no ${field}`);
      // The Pay Index date is the last job update, so a quiet catalogue is not a failure by itself; the jobs feed is generated per request.
      else if (field === "generatedAt" && Date.now() - date.getTime() > MAX_AGE_MS) problems.push(`${path} is older than 36 hours`);
      if (path === "/feed/jobs.json" && Number(data.count) === 0) problems.push("/feed/jobs.json lists no roles");
    } catch (e) {
      problems.push(`${path} unreadable: ${(e as Error).message}`);
    }
  }
  return { at: new Date().toISOString(), ok: problems.length === 0, problems };
}

export async function getAiHealth(): Promise<AiHealth | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  try {
    return row ? (JSON.parse(row.value) as AiHealth) : null;
  } catch {
    return null;
  }
}

/** Runs the check at most every 6 hours (the cron route calls this every 10 minutes). */
export async function runAiHealth(): Promise<AiHealth | null> {
  const last = await getAiHealth();
  if (last && Date.now() - new Date(last.at).getTime() < EVERY_MS) return null;
  const result = await checkAiLayer();
  const value = JSON.stringify(result);
  await prisma.appSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  if (!result.ok) console.error("ai-layer health check failed:", result.problems.join("; "));
  return result;
}
