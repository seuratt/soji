import { prisma } from "@/lib/prisma";
import { TECH_AI_SIGNAL, type JobRole } from "@/lib/job-roles";
import { summaryOf } from "@/lib/tech-jobs/queries";
import { getTechSettings } from "@/lib/tech-jobs/settings";

export type HubTechJob = { id: string; slug: string; title: string; company: string; location: string; summary: string; lastSeenAt: Date };

/** Pure rule (tested): the role's title matches the hub, and title + summary say it is AI training work. */
export const isHubTechJob = (role: JobRole, j: { title: string; summary: string }) =>
  role.match.test(j.title) && TECH_AI_SIGNAL.test(`${j.title}\n${j.summary}`);

const cache = new Map<string, { at: number; v: HubTechJob[] }>();

/**
 * Remote Tech & Startups roles for an AI training hub (SEO-25), kept 10 minutes. Empty while the Tech section is off (its pages
 * would 404) or when the hub has no Tech rule. SQL pre-filters on the title keywords; the exact rule runs here.
 */
export async function aiHubTechJobs(role: JobRole): Promise<HubTechJob[]> {
  const tech = role.aiHub?.tech;
  if (!tech) return [];
  const hit = cache.get(role.slug);
  if (hit && Date.now() - hit.at < 600_000) return hit.v;
  let v: HubTechJob[] = [];
  try {
    if ((await getTechSettings()).publicOn) {
      const rows = await prisma.techJob.findMany({
        where: { closedAt: null, OR: tech.keywords.map((k) => ({ title: { contains: k } })) },
        select: { id: true, slug: true, title: true, company: true, location: true, description: true, lastSeenAt: true },
        orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
        take: 300,
      });
      v = rows
        .map(({ description, ...r }) => ({ ...r, summary: summaryOf(description) }))
        .filter((j) => isHubTechJob(role, j));
    }
  } catch (e) {
    console.error("[ai-hub] tech roles failed", e instanceof Error ? e.message.slice(0, 160) : "error");
  }
  cache.set(role.slug, { at: Date.now(), v });
  return v;
}
